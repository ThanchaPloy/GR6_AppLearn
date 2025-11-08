import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';

const router = express.Router();

// List comments for an assignment
router.get('/assignment/:assignmentId', async (req, res) => {
	try {
		const assignmentId = req.params.assignmentId;
		console.log('[comments] Loading comments for assignment:', assignmentId);
		
		const list = await pbAdmin.collection('comments').getFullList({
			filter: `assignment = "${assignmentId}"`,
			sort: '-created',
			expand: 'author'
		});
		
		console.log('[comments] Found comments:', list.length);
		
		const formattedComments = list.map(comment => ({
			id: comment.id,
			content: comment.content,
			assignmentId: comment.assignment,
			authorId: comment.author,
			authorName: comment.expand?.author?.name || comment.expand?.author?.email || 'Anonymous',
			created: comment.created
		}));
		
		res.json({ success: true, comments: formattedComments });
	} catch (e) {
		console.error('[comments] Error loading comments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Create a comment
router.post('/', pbAuth, async (req, res) => {
	try {
		// ใช้ user ID จาก pbAuth middleware (จาก token) แทนการรับจาก body
		const authorRecordId = req.user?.id;
		if (!authorRecordId) {
			return res.status(401).json({ 
				success: false, 
				message: 'Unauthorized: user ID not found' 
			});
		}
		
		// รับข้อมูลจาก frontend
		const { content, assignment } = req.body || {};
		
		console.log('[comments] Creating comment:', { content, assignment, author: authorRecordId });
		
		if (!content || !assignment) {
			return res.status(400).json({ 
				success: false, 
				message: 'Missing required fields: content, assignment' 
			});
		}
		
		// สร้างคอมเมนต์ใน PocketBase ด้วย relation fields ที่ถูกต้อง
		const commentData = {
			content: content.trim(),
			assignment: assignment,     // relation field
			author: authorRecordId,     // relation field (จาก token)
		};
		
		console.log('[comments] Creating comment with data:', commentData);
		const comment = await pbAdmin.collection('comments').create(commentData);
		
		console.log('[comments] Comment created successfully:', comment.id);
		
		res.status(201).json({ 
			success: true, 
			comment: comment
		});
	} catch (e) {
		console.error('[comments] Error creating comment:', e);
		res.status(500).json({ 
			success: false, 
			message: e?.message || String(e),
			details: e?.response || e
		});
	}
});

// Delete a comment (only author or admin)
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		const commentId = req.params.id;
		console.log('[comments] Deleting comment:', commentId);
		
		// Get comment to check ownership
		const comment = await pbAdmin.collection('comments').getOne(commentId).catch(() => null);
		if (!comment) {
			return res.status(404).json({ success: false, message: 'Comment not found' });
		}
		
		// Check permission (if user is authenticated)
		if (req.user) {
			const userId = req.user.id;
			const isAuthor = comment.author === userId;
			const isAdmin = req.user.role === 'admin';
			
			if (!isAuthor && !isAdmin) {
				return res.status(403).json({ 
					success: false, 
					message: 'Forbidden: Only the comment author or admin can delete this comment' 
				});
			}
		}
		
		await pbAdmin.collection('comments').delete(commentId);
		
		console.log('[comments] Comment deleted successfully');
		res.json({ success: true, message: 'Comment deleted successfully' });
	} catch (e) {
		console.error('[comments] Error deleting comment:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get all comments (for debugging)
router.get('/all', async (req, res) => {
	try {
		const list = await pbAdmin.collection('comments').getFullList({
			sort: '-created',
			expand: 'author,assignment'
		});
		
		console.log('[comments] Total comments:', list.length);
		res.json({ success: true, comments: list });
	} catch (e) {
		console.error('[comments] Error loading all comments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Debug: Get assignments for testing
router.get('/debug/assignments', async (req, res) => {
	try {
		const assignments = await pbAdmin.collection('assignments').getFullList({
			sort: '-created'
		});
		res.json({ success: true, assignments: assignments });
	} catch (e) {
		console.error('[comments] Error loading assignments:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Debug: Get users for testing  
router.get('/debug/users', async (req, res) => {
	try {
		const students = await pbAdmin.collection('students').getFullList({
			sort: '-created'
		});
		const teachers = await pbAdmin.collection('teachers').getFullList({
			sort: '-created'
		});
		res.json({ success: true, students: students, teachers: teachers });
	} catch (e) {
		console.error('[comments] Error loading users:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;