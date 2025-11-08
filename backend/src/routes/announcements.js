import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';

const router = express.Router();

// List announcements for a class (MUST be before /:id route)
router.get('/class/:classId', async (req, res) => {
	try {
		const list = await pbAdmin.collection('announcements').getFullList({
			filter: `class = "${req.params.classId}"`,
			sort: '-created',
		});
		res.json({ success: true, items: list });
	} catch (e) {
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Create an announcement (teacher/admin)
router.post('/', pbAuth, async (req, res) => {
	try {
		const { title, content, class: classId } = req.body || {};
		if (!title || !classId) return res.status(400).json({ success: false, message: 'Missing title or class' });
		
		const userId = req.user?.id;
		
		const record = await pbAdmin.collection('announcements').create({
			title,
			content: content || '',
			class: classId,
			author: userId,
		});
		
		res.status(201).json({ success: true, announcement: record });
	} catch (e) {
		console.error('Error creating announcement:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get announcement by id
router.get('/:id', async (req, res) => {
	try {
		const r = await pbAdmin.collection('announcements').getOne(req.params.id);
		res.json({ success: true, announcement: r });
	} catch (e) {
		res.status(404).json({ success: false, message: 'Announcement not found' });
	}
});

// Delete announcement
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		await pbAdmin.collection('announcements').delete(req.params.id);
		res.json({ success: true, message: 'Announcement deleted successfully' });
	} catch (e) {
		console.error('Error deleting announcement:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update announcement
router.put('/:id', pbAuth, async (req, res) => {
	try {
		const { title, content } = req.body || {};
		
		const updateData = {};
		if (title) updateData.title = title;
		if (content !== undefined) updateData.content = content;

		const record = await pbAdmin.collection('announcements').update(req.params.id, updateData);
		res.json({ success: true, announcement: record });
	} catch (e) {
		console.error('Error updating announcement:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

export default router;
