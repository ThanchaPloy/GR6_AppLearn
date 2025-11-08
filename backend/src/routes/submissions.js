import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';

const router = express.Router();

const uploadDir = path.join(process.cwd(), 'backend', 'tmp_uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({ destination: (_, __, cb) => cb(null, uploadDir), filename: (_, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`) });
const upload = multer({ storage });

// Submit an assignment (file upload)
router.post('/:assignmentId', pbAuth, upload.single('file'), async (req, res) => {
	try {
		if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
		const stream = fs.createReadStream(req.file.path);
		const form = { file: stream, student: req.user.id, assignment: req.params.assignmentId };
		const submission = await pbAdmin.collection('submissions').create(form);
		fs.unlink(req.file.path, () => {});
		res.status(201).json({ success: true, submission });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List submissions for an assignment (teacher/admin)
router.get('/assignment/:assignmentId', pbAuth, async (req, res) => {
	try {
		const list = await pbAdmin.collection('submissions').getFullList({ filter: `assignment = "${req.params.assignmentId}"` });
		res.json({ success: true, items: list });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get current user's submission for a specific assignment
router.get('/assignment/:assignmentId/my', pbAuth, async (req, res) => {
	try {
		const assignmentId = req.params.assignmentId;
		const userId = req.user.id;
		
		console.log('[submissions] Getting submission for assignment:', assignmentId, 'user:', userId);
		
		const submission = await pbAdmin.collection('submissions')
			.getFirstListItem(`assignment = "${assignmentId}" && student = "${userId}"`, {
				expand: 'student'
			})
			.catch(() => null);

		if (!submission) {
			return res.json({ 
				success: false, 
				message: 'No submission found',
				submission: null 
			});
		}

		res.json({ 
			success: true, 
			submission 
		});
	} catch (e) {
		console.error('[submissions] Error fetching user submission:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Grade a submission
router.put('/:id/grade', pbAuth, async (req, res) => {
	try {
		const { grade, feedback, return_to_student = false } = req.body || {};
		if (typeof grade === 'undefined') return res.status(400).json({ success: false, message: 'Missing grade' });
		
		// ดึงข้อมูล submission และ assignment
		const submission = await pbAdmin.collection('submissions').getOne(req.params.id, {
			expand: 'assignment,student'
		});
		
		const assignment = submission.expand.assignment;
		
		// ตรวจสอบสิทธิ์ครู
		if (req.user.role === 'teacher' && assignment.author !== req.user.id) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}
		
		const updateData = {
			grade: Number(grade),
			status: 'graded'
		};
		
		if (feedback) updateData.feedback = feedback;
		if (return_to_student) updateData.returned = true;
		
		const updated = await pbAdmin.collection('submissions').update(req.params.id, updateData);
		
		// เพิ่มเหรียญให้นักเรียนตามคะแนนที่ได้
		if (Number(grade) > 0 && submission.expand.student) {
			try {
				const coinReward = Math.floor(Number(grade) * 5); // 5 เหรียญต่อคะแนน
				const studentId = submission.student;
				
				const studentRecord = await pbAdmin.collection('students')
					.getFirstListItem(`user = "${studentId}"`)
					.catch(() => null);

				if (studentRecord) {
					const currentMetadata = studentRecord.extra_info || {};
					const currentCoins = currentMetadata.coins || 5000;
					const newCoins = currentCoins + coinReward;

					const updatedMetadata = {
						...currentMetadata,
						coins: newCoins,
						lastCoinUpdate: new Date().toISOString(),
						coinHistory: [
							...(currentMetadata.coinHistory || []).slice(-9),
							{
								type: 'add',
								amount: coinReward,
								reason: `Assignment grade: ${assignment.title}`,
								assignment_id: assignment.id,
								grade: Number(grade),
								max_points: assignment.points,
								date: new Date().toISOString()
							}
						]
					};

					await pbAdmin.collection('students').update(studentRecord.id, {
						extra_info: updatedMetadata
					});
				}
			} catch (coinError) {
				console.error('Failed to add coins:', coinError);
			}
		}
		
		res.json({ 
			success: true, 
			submission: updated,
			coin_reward: Number(grade) > 0 ? Math.floor(Number(grade) * 5) : 0
		});
	} catch (e) {
		console.error('Error grading submission:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Submit an assignment with text content (in addition to file upload)
router.post('/:assignmentId/submit', pbAuth, upload.array('attachments', 5), async (req, res) => {
	try {
		const assignmentId = req.params.assignmentId;
		const { text_content } = req.body || {};
		const userId = req.user.id;

		if (req.user.role !== 'student') {
			return res.status(403).json({ success: false, message: 'Students only' });
		}

		// ตรวจสอบว่า assignment มีอยู่
		const assignment = await pbAdmin.collection('assignments').getOne(assignmentId);
		
		// ตรวจสอบว่าส่งไปแล้วหรือยัง
		const existingSubmission = await pbAdmin.collection('submissions')
			.getFirstListItem(`assignment = "${assignmentId}" && student = "${userId}"`)
			.catch(() => null);

		if (existingSubmission) {
			return res.status(400).json({ 
				success: false, 
				message: 'Assignment already submitted',
				submission: existingSubmission
			});
		}

		// ตรวจสอบ due date
		const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date();
		if (isOverdue && !assignment.allow_late_submissions) {
			return res.status(400).json({ 
				success: false, 
				message: 'Assignment is overdue and late submissions are not allowed'
			});
		}

		const submissionData = {
			assignment: assignmentId,
			student: userId,
			status: isOverdue ? 'late' : 'turned_in',
			submitted_at: new Date().toISOString()
		};

		if (text_content) {
			submissionData.text_content = text_content;
		}

		// Handle file uploads
		if (req.files && req.files.length > 0) {
			const formData = new FormData();
			
			Object.keys(submissionData).forEach(key => {
				formData.append(key, submissionData[key]);
			});

			req.files.forEach(file => {
				formData.append('attachments', fs.createReadStream(file.path), file.originalname);
			});

			const submission = await pbAdmin.collection('submissions').create(formData);
			
			// Cleanup temp files
			req.files.forEach(file => {
				fs.unlink(file.path, () => {});
			});

			res.status(201).json({ 
				success: true, 
				submission,
				message: isOverdue ? 'Late submission accepted' : 'Assignment submitted successfully'
			});
		} else {
			const submission = await pbAdmin.collection('submissions').create(submissionData);
			res.status(201).json({ 
				success: true, 
				submission,
				message: isOverdue ? 'Late submission accepted' : 'Assignment submitted successfully'
			});
		}

	} catch (e) {
		console.error('Error submitting assignment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get student's submissions
router.get('/student/my-submissions', pbAuth, async (req, res) => {
	try {
		const userId = req.user.id;
		
		if (req.user.role !== 'student') {
			return res.status(403).json({ success: false, message: 'Students only' });
		}

		const submissions = await pbAdmin.collection('submissions').getFullList({
			filter: `student = "${userId}"`,
			expand: 'assignment,assignment.class',
			sort: '-submitted_at,-created'
		});

		res.json({
			success: true,
			submissions
		});

	} catch (e) {
		console.error('Error fetching student submissions:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update submission (before grading)
router.put('/:id', pbAuth, upload.array('attachments', 5), async (req, res) => {
	try {
		const submissionId = req.params.id;
		const { text_content } = req.body || {};
		const userId = req.user.id;

		const submission = await pbAdmin.collection('submissions').getOne(submissionId, {
			expand: 'assignment'
		});

		// ตรวจสอบสิทธิ์
		if (req.user.role === 'student' && submission.student !== userId) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		// ตรวจสอบว่ายังแก้ไขได้หรือไม่
		if (submission.status === 'graded') {
			return res.status(400).json({ 
				success: false, 
				message: 'Cannot modify graded submission'
			});
		}

		const assignment = submission.expand.assignment;
		const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date();
		
		const updateData = {};
		if (text_content !== undefined) updateData.text_content = text_content;
		if (isOverdue) updateData.status = 'late';

		// Handle additional file uploads
		if (req.files && req.files.length > 0) {
			const formData = new FormData();
			
			Object.keys(updateData).forEach(key => {
				formData.append(key, updateData[key]);
			});

			req.files.forEach(file => {
				formData.append('attachments', fs.createReadStream(file.path), file.originalname);
			});

			const updatedSubmission = await pbAdmin.collection('submissions').update(submissionId, formData);
			
			req.files.forEach(file => {
				fs.unlink(file.path, () => {});
			});

			res.json({ 
				success: true, 
				submission: updatedSubmission,
				message: 'Submission updated successfully'
			});
		} else {
			const updatedSubmission = await pbAdmin.collection('submissions').update(submissionId, updateData);
			res.json({ 
				success: true, 
				submission: updatedSubmission,
				message: 'Submission updated successfully'
			});
		}

	} catch (e) {
		console.error('Error updating submission:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;
