import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';

const router = express.Router();

// Enroll current user into a class
router.post('/:classId/enroll', pbAuth, async (req, res) => {
	try {
		const classId = req.params.classId;
		// only admin/teacher may directly create an active enrollment for a user
		const role = req.user?.role;
		if (role === 'student' || !role) {
			return res.status(403).json({ success: false, message: 'Students must request to join via class code' });
		}

		// admin/teacher: create enrollment, assume active
		const student = req.body?.student || req.user.id; // allow specifying student when admin
		const record = await pbAdmin.collection('enrollments').create({ class: classId, student: student, status: 'active', joined_at: new Date().toISOString() });
		res.status(201).json({ success: true, enrollment: record });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Join a class using its code (students use this to request join)
router.post('/join', pbAuth, async (req, res) => {
	try {
		const { code } = req.body || {};
		if (!code) return res.status(400).json({ success: false, message: 'Missing class code' });

		// find class by code
		const list = await pbAdmin.collection('classes').getList(1, 1, { filter: `code = "${code}"` }).catch(() => ({ items: [] }));
		const items = list?.items || [];
		if (!items || items.length === 0) return res.status(404).json({ success: false, message: 'Class not found' });
		const cls = items[0];

		// check existing enrollment
		const existing = await pbAdmin.collection('enrollments').getFullList({ filter: `class = "${cls.id}" && student = "${req.user.id}"` });
		if (existing && existing.length > 0) return res.status(409).json({ success: false, message: 'Already requested or enrolled' });

		// create enrollment with status 'invited' (teacher/admin can accept and make active)
		const record = await pbAdmin.collection('enrollments').create({ class: cls.id, student: req.user.id, status: 'invited' });
		res.status(201).json({ success: true, enrollment: record });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Unenroll (remove own enrollment)
router.delete('/:classId/enroll', pbAuth, async (req, res) => {
	try {
		const classId = req.params.classId;
		// find enrollment by class and user
		const list = await pbAdmin.collection('enrollments').getFullList({ filter: `class = "${classId}" && student = "${req.user.id}"` });
		if (!list || list.length === 0) return res.status(404).json({ success: false, message: 'Enrollment not found' });
		await pbAdmin.collection('enrollments').delete(list[0].id);
		res.json({ success: true, message: 'Unenrolled' });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get all enrollments for current user
router.get('/my-enrollments', pbAuth, async (req, res) => {
	try {
		const userId = req.user?.id;
		const role = req.user?.role;

		if (role === 'student') {
			const enrollments = await pbAdmin.collection('enrollments').getFullList({
				filter: `student = "${userId}"`,
				expand: 'class,class.teacher',
				sort: '-joined_at'
			});

			// เพิ่มข้อมูลสถิติสำหรับแต่ละคลาส
			const enrichedEnrollments = await Promise.all(enrollments.map(async (enrollment) => {
				const classId = enrollment.class;
				
				// ดึงข้อมูล assignments และ submissions
				const assignments = await pbAdmin.collection('assignments').getFullList({
					filter: `class = "${classId}" && status = "published"`
				});

				const submissions = await pbAdmin.collection('submissions').getFullList({
					filter: `assignment.class = "${classId}" && student = "${userId}"`
				});

				const gradedSubmissions = submissions.filter(s => s.grade !== null && s.grade !== undefined);
				const averageGrade = gradedSubmissions.length > 0 ?
					gradedSubmissions.reduce((sum, s) => sum + Number(s.grade || 0), 0) / gradedSubmissions.length : 0;

				return {
					...enrollment,
					student_progress: {
						total_assignments: assignments.length,
						submitted_assignments: submissions.length,
						graded_assignments: gradedSubmissions.length,
						average_grade: Math.round(averageGrade * 100) / 100,
						completion_rate: assignments.length > 0 ? 
							Math.round((submissions.length / assignments.length) * 100) : 0
					}
				};
			}));

			res.json({
				success: true,
				enrollments: enrichedEnrollments,
				total_classes: enrichedEnrollments.length
			});

		} else if (role === 'teacher') {
			// สำหรับครู ดึงคลาสที่สอนและจำนวนนักเรียน
			const classes = await pbAdmin.collection('classes').getFullList({
				filter: `teacher = "${userId}"`
			});

			const classesWithEnrollments = await Promise.all(classes.map(async (classItem) => {
				const enrollments = await pbAdmin.collection('enrollments').getFullList({
					filter: `class = "${classItem.id}" && status = "active"`
				});

				return {
					class: classItem,
					student_count: enrollments.length,
					enrollments: enrollments
				};
			}));

			res.json({
				success: true,
				classes: classesWithEnrollments,
				total_classes: classesWithEnrollments.length,
				total_students: classesWithEnrollments.reduce((sum, c) => sum + c.student_count, 0)
			});

		} else {
			// Admin: ดูทุกอย่าง
			const allEnrollments = await pbAdmin.collection('enrollments').getFullList({
				expand: 'class,student',
				sort: '-joined_at'
			});

			res.json({
				success: true,
				enrollments: allEnrollments,
				total_enrollments: allEnrollments.length
			});
		}

	} catch (e) {
		console.error('Error fetching user enrollments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Approve enrollment (teacher/admin)
router.put('/:enrollmentId/approve', pbAuth, async (req, res) => {
	try {
		const enrollmentId = req.params.enrollmentId;
		const userId = req.user?.id;
		const role = req.user?.role;

		const enrollment = await pbAdmin.collection('enrollments').getOne(enrollmentId, {
			expand: 'class'
		});

		const classRecord = enrollment.expand?.class;
		if (!classRecord) {
			return res.status(404).json({ success: false, message: 'Class not found' });
		}

		// ตรวจสอบสิทธิ์
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = role === 'admin';

		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		// อัพเดตสถานะ
		const updatedEnrollment = await pbAdmin.collection('enrollments').update(enrollmentId, {
			status: 'active',
			joined_at: new Date().toISOString()
		});

		res.json({
			success: true,
			enrollment: updatedEnrollment,
			message: 'Enrollment approved'
		});

	} catch (e) {
		console.error('Error approving enrollment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Reject enrollment (teacher/admin)
router.put('/:enrollmentId/reject', pbAuth, async (req, res) => {
	try {
		const enrollmentId = req.params.enrollmentId;
		const userId = req.user?.id;
		const role = req.user?.role;

		const enrollment = await pbAdmin.collection('enrollments').getOne(enrollmentId, {
			expand: 'class'
		});

		const classRecord = enrollment.expand?.class;
		if (!classRecord) {
			return res.status(404).json({ success: false, message: 'Class not found' });
		}

		// ตรวจสอบสิทธิ์
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = role === 'admin';

		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		// ลบ enrollment
		await pbAdmin.collection('enrollments').delete(enrollmentId);

		res.json({
			success: true,
			message: 'Enrollment rejected and removed'
		});

	} catch (e) {
		console.error('Error rejecting enrollment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get pending enrollments for a class (teacher/admin)
router.get('/class/:classId/pending', pbAuth, async (req, res) => {
	try {
		const classId = req.params.classId;
		const userId = req.user?.id;
		const role = req.user?.role;

		// ตรวจสอบสิทธิ์
		const classRecord = await pbAdmin.collection('classes').getOne(classId);
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = role === 'admin';

		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		const pendingEnrollments = await pbAdmin.collection('enrollments').getFullList({
			filter: `class = "${classId}" && status = "invited"`,
			expand: 'student,student.user',
			sort: '-created'
		});

		res.json({
			success: true,
			class: classRecord,
			pending_enrollments: pendingEnrollments,
			total_pending: pendingEnrollments.length
		});

	} catch (e) {
		console.error('Error fetching pending enrollments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;
