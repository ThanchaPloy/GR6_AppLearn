import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Configure multer to save files temporarily
const uploadDir = path.join(process.cwd(), 'backend', 'tmp_uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
	destination: (_, __, cb) => cb(null, uploadDir),
	filename: (_, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`),
});

const upload = multer({ storage });

const router = express.Router();

// Create an assignment (teacher/admin) - temporarily without auth for testing
router.post('/', upload.array('attachments', 10), async (req, res) => {
	try {
		const { title, class: classId, dueDate, points, description, section, dueTime, youtubeUrl, otherLink } = req.body || {};
		
		console.log('[assignments.js] Creating assignment with data:', { title, classId, dueDate, points, section, dueTime });
		console.log('[assignments.js] Files received:', req.files?.length || 0, 'files');
		
		if (!title || !classId) {
			return res.status(400).json({ success: false, message: 'Missing title or class' });
		}
		
		// รวม links เข้ากับ description
		let fullDescription = description || '';
		if (youtubeUrl || otherLink || section) {
			const linksInfo = [];
			if (youtubeUrl) linksInfo.push(`YouTube: ${youtubeUrl}`);
			if (otherLink) linksInfo.push(`Link: ${otherLink}`);
			if (section) linksInfo.push(`Section: ${section}`);
			
			if (linksInfo.length > 0) {
				fullDescription += (fullDescription ? '\n\n' : '') + 'Links:\n' + linksInfo.join('\n');
			}
		}

		// Handle file uploads with PocketBase
		if (req.files && req.files.length > 0) {
			console.log('[assignments.js] Creating assignment with', req.files.length, 'files');
			
			// Create object for PocketBase with file streams
			const assignmentData = {
				title,
				class: classId,
				description: fullDescription,
				due_date: dueDate || '',
				points: points || 0,
				status: 'published'
			};

			// Add files as read streams (PocketBase expects this format)
			if (req.files.length === 1) {
				assignmentData.attachments = fs.createReadStream(req.files[0].path);
			} else {
				// For multiple files, create array of streams
				assignmentData.attachments = req.files.map(file => fs.createReadStream(file.path));
			}

			const record = await pbAdmin.collection('assignments').create(assignmentData);
			
			// Clean up temp files
			req.files.forEach(file => fs.unlink(file.path, () => {}));
			
			console.log('[assignments.js] Assignment with files created:', record.id);
			return res.status(201).json({ success: true, assignment: record });
		} else {
			// Create without files
			const assignmentData = {
				title,
				class: classId,
				description: fullDescription,
				due_date: dueDate,
				points: points || 0,
				status: 'published'
			};

			console.log('[assignments.js] Creating assignment without files:', assignmentData);
			const record = await pbAdmin.collection('assignments').create(assignmentData);
			console.log('[assignments.js] Assignment created:', record.id);
			return res.status(201).json({ success: true, assignment: record });
		}
	} catch (e) {
		console.error('[assignments.js] Error creating assignment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List assignments for a class
router.get('/class/:classId', async (req, res) => {
	try {
		const list = await pbAdmin.collection('assignments').getFullList({ 
			filter: `class = "${req.params.classId}"`,
			sort: '-created'
		});
		res.json({ success: true, items: list });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List all assignments for teacher/admin
router.get('/teacher/all', pbAuth, async (req, res) => {
	try {
		const list = await pbAdmin.collection('assignments').getFullList({ 
			filter: `author = "${req.user?.id || ''}"`,
			sort: '-created',
			expand: 'class'
		});
		
		console.log('[assignments.js] Retrieved assignments for teacher:', req.user?.id, 'count:', list.length);
		
		res.json({ success: true, items: list });
	} catch (e) {
		console.error('[assignments.js] Error fetching teacher assignments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// List all assignments (temporary endpoint for testing without auth)
router.get('/all', async (req, res) => {
	try {
		const list = await pbAdmin.collection('assignments').getFullList({ 
			sort: '-created',
			expand: 'class'
		});
		
		console.log('[assignments.js] Retrieved all assignments, count:', list.length);
		
		res.json({ success: true, items: list });
	} catch (e) {
		console.error('[assignments.js] Error fetching all assignments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get assignment by id
router.get('/:id', async (req, res) => {
	try {
		const r = await pbAdmin.collection('assignments').getOne(req.params.id, {
			expand: 'class,author,topic'
		});
		res.json({ success: true, assignment: r });
	} catch (e) {
		res.status(404).json({ success: false, message: 'Assignment not found' });
	}
});

// Get submissions for a specific assignment (teacher only)
router.get('/:id/submissions', pbAuth, async (req, res) => {
	try {
		const assignmentId = req.params.id;
		
		// ตรวจสอบว่าครูเป็นเจ้าของ assignment หรือไม่
		const assignment = await pbAdmin.collection('assignments').getOne(assignmentId);
		if (req.user.role === 'teacher' && assignment.author !== req.user.id) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		const submissions = await pbAdmin.collection('submissions').getFullList({
			filter: `assignment = "${assignmentId}"`,
			expand: 'student',
			sort: '-submitted_at,-created'
		});

		// สถิติ
		const totalSubmissions = submissions.length;
		const gradedSubmissions = submissions.filter(s => s.grade !== null && s.grade !== undefined);
		const averageGrade = gradedSubmissions.length > 0 ? 
			gradedSubmissions.reduce((sum, s) => sum + Number(s.grade || 0), 0) / gradedSubmissions.length : 0;

		res.json({
			success: true,
			assignment: assignment,
			submissions: submissions,
			statistics: {
				total_submissions: totalSubmissions,
				graded_submissions: gradedSubmissions.length,
				pending_submissions: totalSubmissions - gradedSubmissions.length,
				average_grade: averageGrade.toFixed(2)
			}
		});

	} catch (e) {
		console.error('Error fetching assignment submissions:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get assignments for a student
router.get('/student/my-assignments', pbAuth, async (req, res) => {
	try {
		if (req.user.role !== 'student') {
			return res.status(403).json({ success: false, message: 'Students only' });
		}

		// ดึงคลาสที่นักเรียนลงทะเบียน
		const enrollments = await pbAdmin.collection('enrollments').getFullList({
			filter: `student = "${req.user.id}" && status = "active"`,
			expand: 'class'
		});

		if (enrollments.length === 0) {
			return res.json({ success: true, assignments: [] });
		}

		const classIds = enrollments.map(e => e.class);
		const classFilter = `class in ("${classIds.join('","')}")`;

		// ดึง assignments
		const assignments = await pbAdmin.collection('assignments').getFullList({
			filter: `${classFilter} && status = "published"`,
			expand: 'class,topic',
			sort: '-created'
		});

		// เพิ่มข้อมูลการส่งงานของนักเรียน
		const enrichedAssignments = await Promise.all(assignments.map(async (assignment) => {
			const submission = await pbAdmin.collection('submissions').getFirstListItem(
				`assignment = "${assignment.id}" && student = "${req.user.id}"`,
			).catch(() => null);

			const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date();
			const status = submission ? submission.status || 'turned_in' : (isOverdue ? 'missing' : 'assigned');

			return {
				...assignment,
				student_submission: submission,
				status: status,
				is_overdue: isOverdue,
				can_submit: !submission || assignment.allow_late_submissions
			};
		}));

		res.json({
			success: true,
			assignments: enrichedAssignments,
			enrolled_classes: enrollments.map(e => e.expand.class)
		});

	} catch (e) {
		console.error('Error fetching student assignments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Delete assignment (only teacher who owns the class or admin)
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		const assignmentId = req.params.id;
		const assignment = await pbAdmin.collection('assignments').getOne(assignmentId).catch(() => null);
		if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

		// Get the class to check teacher
		const classRecord = await pbAdmin.collection('classes').getOne(assignment.class).catch(() => null);
		if (!classRecord) return res.status(404).json({ success: false, message: 'Class not found' });

		const userId = req.user?.id;
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = req.user?.role === 'admin';

		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Forbidden: Only the class teacher or admin can delete assignments' });
		}

		await pbAdmin.collection('assignments').delete(assignmentId);
		res.json({ success: true, message: 'Assignment deleted successfully' });
	} catch (e) {
		console.error('Error deleting assignment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update assignment (only teacher who owns the class or admin)
const updateAssignmentHandler = async (req, res) => {
	try {
		const assignmentId = req.params.id;
		const assignment = await pbAdmin.collection('assignments').getOne(assignmentId).catch(() => null);
		if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

		// Get the class to check teacher
		const classRecord = await pbAdmin.collection('classes').getOne(assignment.class).catch(() => null);
		if (!classRecord) return res.status(404).json({ success: false, message: 'Class not found' });

		const userId = req.user?.id;
		const isTeacher = classRecord.teacher === userId;
		const isAdmin = req.user?.role === 'admin';

		if (!isTeacher && !isAdmin) {
			return res.status(403).json({ success: false, message: 'Forbidden: Only the class teacher or admin can update assignments' });
		}

		const { title, description, due_date, points, youtubeUrl, otherLink, section } = req.body || {};
		
		// รวม links เข้ากับ description
		let fullDescription = description || '';
		if (youtubeUrl || otherLink || section) {
			const linksInfo = [];
			if (youtubeUrl) linksInfo.push(`YouTube: ${youtubeUrl}`);
			if (otherLink) linksInfo.push(`Link: ${otherLink}`);
			if (section) linksInfo.push(`Section: ${section}`);
			
			if (linksInfo.length > 0) {
				fullDescription += (fullDescription ? '\n\n' : '') + 'Links:\n' + linksInfo.join('\n');
			}
		}

		const updateData = {};
		if (title) updateData.title = title;
		if (fullDescription !== undefined) updateData.description = fullDescription;
		if (due_date) updateData.due_date = due_date;
		if (points !== undefined) updateData.points = points;

		const record = await pbAdmin.collection('assignments').update(assignmentId, updateData);
		res.json({ success: true, assignment: record });
	} catch (e) {
		console.error('Error updating assignment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
};

router.put('/:id', pbAuth, updateAssignmentHandler);
router.patch('/:id', pbAuth, updateAssignmentHandler);

export default router;
