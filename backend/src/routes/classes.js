import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';
import PocketBase from 'pocketbase';

const router = express.Router();

// Helper: generate a short unique class code (6 chars A-Z0-9)
function genCode(len = 6) {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
	let out = '';
	for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
	return out;
}

// Create a class (admin or teacher)
router.post('/', pbAuth, async (req, res) => {
	try {
		// Only admins and teachers can create classes
		const role = req.user?.role;
		if (role !== 'admin' && role !== 'teacher') return res.status(403).json({ success: false, message: 'Forbidden' });

		// Expect UI to send { name, section, teacher? }
		const { name, section, teacher } = req.body || {};
		if (!name) return res.status(400).json({ success: false, message: 'Missing name' });

		// If creator is a teacher, force teacher to be the creating user
		const data = { name };
		if (typeof section !== 'undefined') data.section = section;
		if (role === 'teacher') {
			data.teacher = req.user.id;
		} else if (role === 'admin' && typeof teacher !== 'undefined') {
			data.teacher = teacher;
		}

		// generate unique class code (field name `code` in PocketBase schema)
		let codeVal;
		let attempts = 0;
		while (!codeVal && attempts < 6) {
			attempts++;
			const c = genCode(6);
			const exists = await pbAdmin.collection('classes').getList(1, 1, { filter: `code = "${c}"` }).catch(() => ({ totalItems: 0 }));
			if (!exists || !exists.totalItems) {
				codeVal = c;
				break;
			}
		}
		if (!codeVal) codeVal = genCode(8); // fallback
		data.code = codeVal;

		const record = await pbAdmin.collection('classes').create(data);
		res.status(201).json({ success: true, class: record });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List classes (optionally filter by teacher)
router.get('/', async (req, res) => {
	try {
		const { teacher } = req.query || {};
		const filter = teacher ? `teacher = "${teacher}"` : undefined;
		const list = filter ? await pbAdmin.collection('classes').getFullList({ filter }) : await pbAdmin.collection('classes').getFullList();
		res.json({ success: true, items: list });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List classes for the authenticated user
router.get('/mine', pbAuth, async (req, res) => {
	try {
		console.log('[classes] GET /mine called', { user: req.user && { id: req.user.id, role: req.user.role } });
		const userId = req.user?.id;
		const role = req.user?.role;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

		if (role === 'student') {
			// Use admin client to read enrollments (regular users cannot read enrollments directly)
			try {
				let enrollments = [];
				let adminClientForQuery = null;
				if (pbAdmin && pbAdmin.authStore && pbAdmin.authStore.isValid) {
					// admin client can expand class in a single query
					adminClientForQuery = pbAdmin;
					enrollments = await pbAdmin.collection('enrollments').getFullList({ filter: `student = "${userId}"`, expand: 'class' });
				} else {
					// try a one-time admin auth (useful when pbAdmin didn't authenticate at module load)
					try {
						const adminEmail = process.env.PB_ADMIN_EMAIL;
						const adminPass = process.env.PB_ADMIN_PASS;
						const pbUrl = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
						if (adminEmail && adminPass) {
							const r = await fetch(`${pbUrl}/api/admins/auth-with-password`, {
								method: 'POST',
								headers: { 'Content-Type': 'application/json' },
								body: JSON.stringify({ identity: adminEmail, password: adminPass })
							}).catch(() => null);
							if (r && r.ok) {
								const jd = await r.json();
								const tmpPb = new PocketBase(pbUrl);
								tmpPb.authStore.save(jd.token, jd.admin);
								adminClientForQuery = tmpPb;
								enrollments = await tmpPb.collection('enrollments').getFullList({ filter: `student = "${userId}"`, expand: 'class' });
							}
						}
					} catch (e) {
						// ignore and fallback to request-scoped client
					}
					if (!enrollments || !enrollments.length) {
						enrollments = await pb.collection('enrollments').getFullList({ filter: `student = "${userId}"`, expand: 'class' }).catch(() => []);
					}
				}

				console.log('[classes] Found enrollments (count):', enrollments.length);
				const classes = [];
				for (const e of enrollments) {
					// try to use expanded class if available
					const expanded = e.expand && e.expand.class;
					if (expanded) {
						classes.push(expanded);
						continue;
					}
					const cid = e.class;
					if (!cid) continue;
					const c = await (pbAdmin && pbAdmin.authStore && pbAdmin.authStore.isValid ? pbAdmin : pb).collection('classes').getOne(cid).catch(() => null);
					if (c) classes.push(c);
				}

				console.log('[classes] Returning', classes.length, 'classes for student');
				return res.json({ success: true, items: classes });
			} catch (err) {
				console.warn('[classes] failed to fetch enrollments with admin client:', err?.message);
				return res.json({ success: true, items: [] });
			}
		}

		if (role === 'teacher') {
			const list = await pbAdmin.collection('classes').getFullList({ filter: `teacher = "${userId}"` });
			return res.json({ success: true, items: list });
		}

		// admin: return all classes
		const all = await pbAdmin.collection('classes').getFullList();
		return res.json({ success: true, items: all });
	} catch (e) {
		console.error('[classes] /mine error:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Join a class (students can join; teachers/admins can also join)
router.post('/:id/join', pbAuth, async (req, res) => {
	try {
		console.log('[classes] POST /:id/join called', { params: req.params, user: req.user && { id: req.user.id, role: req.user.role } });
		if (!pbAdmin || !pbAdmin.authStore) console.warn('[classes] pbAdmin or authStore missing at join');
		else console.log('[classes] pbAdmin.authStore.isValid at join=', !!pbAdmin.authStore.isValid);
		const classId = req.params.id;
		const userId = req.user?.id;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

		// check class exists
		const cls = await pbAdmin.collection('classes').getOne(classId).catch(() => null);
		if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });

		// check if enrollment exists
		const existing = await pbAdmin.collection('enrollments').getList(1, 1, { filter: `class = "${classId}" && student = "${userId}"` }).catch((err) => {
			console.warn('[classes] enrollments.getList failed', err && (err.message || err));
			return ({ total: 0 });
		});
		if (existing && existing.total && existing.total > 0) return res.json({ success: true, message: 'Already joined' });

		const payload = { class: classId, student: userId, joined_at: new Date().toISOString(), status: 'active', role_in_class: 'student' };
		console.log('[classes] creating enrollment payload=', payload);
		const rec = await pbAdmin.collection('enrollments').create(payload).catch((err) => {
			console.warn('[classes] enrollments.create failed', err && (err.message || err));
			throw err;
		});
		console.log('[classes] enrollment created', { id: rec?.id });
		res.json({ success: true, enrollment: rec });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Join by classcode (POST { classcode }) - convenience for students who have a code
router.post('/join-by-code', pbAuth, async (req, res) => {
	try {
		console.log('[classes] POST /join-by-code called', { body: req.body, user: req.user && { id: req.user.id, role: req.user.role } });
		if (!pbAdmin || !pbAdmin.authStore) console.warn('[classes] pbAdmin or authStore missing at join-by-code');
		else console.log('[classes] pbAdmin.authStore.isValid at join-by-code=', !!pbAdmin.authStore.isValid);
		const { classcode } = req.body || {};
		const userId = req.user?.id;
		if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
		if (!classcode) return res.status(400).json({ success: false, message: 'Missing classcode' });

		// find the class with this classcode
		const list = await pbAdmin.collection('classes').getList(1, 1, { filter: `code = "${classcode}"` }).catch((err) => {
			console.warn('[classes] classes.getList failed', err && (err.message || err));
			return ({ totalItems: 0 });
		});
		if (!list || !list.totalItems) return res.status(404).json({ success: false, message: 'Class not found' });
		const cls = list.items[0];

		const classId = cls.id;
		// check if enrollment exists
		const existing = await pbAdmin.collection('enrollments').getList(1, 1, { filter: `class = "${classId}" && student = "${userId}"` }).catch((err) => {
			console.warn('[classes] enrollments.getList failed (join-by-code)', err && (err.message || err));
			return ({ total: 0 });
		});
		if (existing && existing.total && existing.total > 0) return res.json({ success: true, message: 'Already joined', class: cls });

		const payload = { class: classId, student: userId, joined_at: new Date().toISOString(), status: 'active', role_in_class: 'student' };
		console.log('[classes] creating enrollment (join-by-code) payload=', payload);
		const rec = await pbAdmin.collection('enrollments').create(payload).catch((err) => {
			console.warn('[classes] enrollments.create failed (join-by-code)', err && (err.message || err));
			throw err;
		});
		console.log('[classes] enrollment created (join-by-code)', { id: rec?.id });
		res.json({ success: true, enrollment: rec, class: cls });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get class by id
router.get('/:id', async (req, res) => {
	try {
		const r = await pbAdmin.collection('classes').getOne(req.params.id, {
			expand: 'teacher'
		});
		res.json({ success: true, class: r });
	} catch (e) {
		res.status(404).json({ success: false, message: 'Class not found' });
	}
});

// Get students in a specific class (for teachers/admins)
router.get('/:id/students', pbAuth, async (req, res) => {
	try {
		const classId = req.params.id;
		const userId = req.user?.id;
		const role = req.user?.role;

		// ตรวจสอบสิทธิ์การดูรายชื่อนักเรียน
		const classRecord = await pbAdmin.collection('classes').getOne(classId);
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = role === 'admin';
		
		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		// ดึงรายการ enrollment ที่ active
		const enrollments = await pbAdmin.collection('enrollments').getFullList({
			filter: `class = "${classId}" && status = "active"`,
			expand: 'student,student.user',
			sort: 'joined_at'
		});

		// ดึงข้อมูล assignments และ submissions เพื่อคำนวณสถิติ
		const assignments = await pbAdmin.collection('assignments').getFullList({
			filter: `class = "${classId}" && status = "published"`
		});

		const studentStats = await Promise.all(enrollments.map(async (enrollment) => {
			const studentId = enrollment.student;
			const studentUser = enrollment.expand?.student?.expand?.user || enrollment.expand?.student;
			
			// คำนวณสถิติการส่งงาน
			const submissions = await pbAdmin.collection('submissions').getFullList({
				filter: `student = "${studentId}" && assignment.class = "${classId}"`
			});

			const totalAssignments = assignments.length;
			const submittedAssignments = submissions.length;
			const gradedSubmissions = submissions.filter(s => s.grade !== null && s.grade !== undefined);
			const averageGrade = gradedSubmissions.length > 0 ? 
				gradedSubmissions.reduce((sum, s) => sum + Number(s.grade || 0), 0) / gradedSubmissions.length : 0;

			return {
				enrollment_id: enrollment.id,
				student: {
					id: studentId,
					user_id: studentUser?.id,
					name: studentUser?.name || `${studentUser?.first_name || ''} ${studentUser?.last_name || ''}`.trim() || studentUser?.email,
					email: studentUser?.email,
					student_id: enrollment.expand?.student?.student_id
				},
				joined_at: enrollment.joined_at,
				role_in_class: enrollment.role_in_class || 'student',
				progress: {
					total_assignments: totalAssignments,
					submitted_assignments: submittedAssignments,
					graded_assignments: gradedSubmissions.length,
					average_grade: Math.round(averageGrade * 100) / 100,
					completion_rate: totalAssignments > 0 ? Math.round((submittedAssignments / totalAssignments) * 100) : 0
				}
			};
		}));

		res.json({
			success: true,
			class: classRecord,
			students: studentStats,
			total_students: studentStats.length,
			class_statistics: {
				total_assignments: assignments.length,
				average_completion_rate: studentStats.length > 0 ? 
					Math.round(studentStats.reduce((sum, s) => sum + s.progress.completion_rate, 0) / studentStats.length) : 0
			}
		});

	} catch (e) {
		console.error('Error fetching class students:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get class statistics (for teachers/admins)
router.get('/:id/statistics', pbAuth, async (req, res) => {
	try {
		const classId = req.params.id;
		const userId = req.user?.id;
		const role = req.user?.role;

		// ตรวจสอบสิทธิ์
		const classRecord = await pbAdmin.collection('classes').getOne(classId);
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = role === 'admin';
		
		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		// ดึงสถิติต่างๆ
		const enrollments = await pbAdmin.collection('enrollments').getFullList({
			filter: `class = "${classId}" && status = "active"`
		});

		const assignments = await pbAdmin.collection('assignments').getFullList({
			filter: `class = "${classId}"`
		});

		const submissions = await pbAdmin.collection('submissions').getFullList({
			filter: `assignment.class = "${classId}"`
		});

		const quizzes = await pbAdmin.collection('quizzes').getFullList({
			filter: `class = "${classId}"`
		});

		const quizAttempts = await pbAdmin.collection('quiz_attempts').getFullList({
			filter: `quiz.class = "${classId}"`
		});

		const materials = await pbAdmin.collection('materials').getFullList({
			filter: `class = "${classId}"`
		});

		// คำนวณสถิติ
		const totalStudents = enrollments.length;
		const totalAssignments = assignments.length;
		const publishedAssignments = assignments.filter(a => a.status === 'published').length;
		const totalSubmissions = submissions.length;
		const gradedSubmissions = submissions.filter(s => s.grade !== null && s.grade !== undefined);
		const averageGrade = gradedSubmissions.length > 0 ?
			gradedSubmissions.reduce((sum, s) => sum + Number(s.grade || 0), 0) / gradedSubmissions.length : 0;

		const totalQuizzes = quizzes.length;
		const publishedQuizzes = quizzes.filter(q => q.status === 'published').length;
		const completedQuizAttempts = quizAttempts.filter(a => a.status === 'submitted');

		res.json({
			success: true,
			class: classRecord,
			statistics: {
				students: {
					total: totalStudents,
					active: enrollments.filter(e => e.status === 'active').length
				},
				assignments: {
					total: totalAssignments,
					published: publishedAssignments,
					draft: assignments.filter(a => a.status === 'draft').length
				},
				submissions: {
					total: totalSubmissions,
					graded: gradedSubmissions.length,
					pending: totalSubmissions - gradedSubmissions.length,
					average_grade: Math.round(averageGrade * 100) / 100
				},
				quizzes: {
					total: totalQuizzes,
					published: publishedQuizzes,
					total_attempts: quizAttempts.length,
					completed_attempts: completedQuizAttempts.length
				},
				materials: {
					total: materials.length
				},
				engagement: {
					submission_rate: totalStudents > 0 && publishedAssignments > 0 ? 
						Math.round((totalSubmissions / (totalStudents * publishedAssignments)) * 100) : 0,
					quiz_participation_rate: totalStudents > 0 && publishedQuizzes > 0 ?
						Math.round((completedQuizAttempts.length / (totalStudents * publishedQuizzes)) * 100) : 0
				}
			}
		});

	} catch (e) {
		console.error('Error fetching class statistics:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update class by id (teacher or admin)
const updateClassHandler = async (req, res) => {
	try {
		const id = req.params.id;
		const existing = await pbAdmin.collection('classes').getOne(id).catch(() => null);
		if (!existing) return res.status(404).json({ success: false, message: 'Class not found' });

		const userId = req.user?.id;
		const isTeacher = existing.teacher === userId;
		const isAdmin = req.user?.role === 'admin';
		if (!isTeacher && !isAdmin) return res.status(403).json({ success: false, message: 'Forbidden' });

		// Allow updating name/section/teacher
		const { name, section, teacher } = req.body || {};
		const data = {};
		if (typeof name !== 'undefined') data.name = name;
		if (typeof section !== 'undefined') data.section = section;
		if (typeof teacher !== 'undefined') data.teacher = teacher;

		const updated = await pbAdmin.collection('classes').update(id, data);
		res.json({ success: true, class: updated });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
};

router.put('/:id', pbAuth, updateClassHandler);
router.patch('/:id', pbAuth, updateClassHandler);

// Delete class by id (teacher or admin)
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		const id = req.params.id;
		const existing = await pbAdmin.collection('classes').getOne(id).catch(() => null);
		if (!existing) return res.status(404).json({ success: false, message: 'Class not found' });

		const userId = req.user?.id;
		const isTeacher = existing.teacher === userId;
		const isAdmin = req.user?.role === 'admin';
		if (!isTeacher && !isAdmin) return res.status(403).json({ success: false, message: 'Forbidden' });

		// delete enrollments for this class to keep DB consistent
		try {
			const enrolls = await pbAdmin.collection('enrollments').getFullList({ filter: `class = "${id}"` }).catch(() => []);
			for (const e of enrolls) {
				await pbAdmin.collection('enrollments').delete(e.id).catch(() => null);
			}
		} catch (err) {
			// non-fatal - continue to delete class record
		}

		await pbAdmin.collection('classes').delete(id);
		res.json({ success: true, message: 'Class deleted' });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;
