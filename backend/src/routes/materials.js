import express from 'express';
import pbAdmin from '../pbAdminClient.js';
import pbAuth from '../middlewares/pbAuth.js';
import multer from 'multer';

// Configure multer for file uploads
const upload = multer({ storage: multer.memoryStorage() });

const router = express.Router();

// Create material - temporarily without auth for testing
router.post('/', upload.array('attachments', 10), async (req, res) => {
	try {
		const { title, description, file, links, class: classId, topic, scheduled_for, youtubeUrl, otherLink } = req.body || {};
		
		console.log('[materials.js] Creating material with data:', { title, classId, description });
		console.log('[materials.js] Files received:', req.files?.length || 0, 'files');
		
		if (!title || !classId) {
			return res.status(400).json({ success: false, message: 'Missing title or class' });
		}

		// Handle file uploads with PocketBase
		if (req.files && req.files.length > 0) {
			console.log('[materials.js] Creating material with', req.files.length, 'files');
			
			// Create FormData for PocketBase with files
			const formData = new FormData();
			formData.append('title', title);
			formData.append('description', description || '');
			formData.append('class', classId);
			formData.append('author', 'test-user'); // Mock user for testing

			// เพิ่ม links ถ้ามี (materials collection มี links field)
			if (links || youtubeUrl || otherLink) {
				const linksData = JSON.stringify({
					youtubeUrl: youtubeUrl || '',
					otherLink: otherLink || '',
					customLinks: links || []
				});
				formData.append('links', linksData);
			}

			// Add each file to FormData
			req.files.forEach((file, index) => {
				formData.append('attachments', file.buffer, file.originalname);
			});

			const material = await pbAdmin.collection('materials').create(formData);
			console.log('[materials.js] Material with files created:', material.id);
			return res.status(201).json({ success: true, material });
		} else {
			// Create without files
			const materialData = {
				title,
				description: description || '',
				class: classId,
				author: 'test-user' // Mock user for testing
			};

			// เพิ่ม links ถ้ามี (materials collection มี links field)
			if (links || youtubeUrl || otherLink) {
				materialData.links = JSON.stringify({
					youtubeUrl: youtubeUrl || '',
					otherLink: otherLink || '',
					customLinks: links || []
				});
			}

			// Handle file upload if present
			if (file) {
				materialData.file = file;
			}

			console.log('[materials.js] Creating material without files:', materialData);
			const material = await pbAdmin.collection('materials').create(materialData);
			console.log('[materials.js] Material created:', material.id);
			return res.status(201).json({ success: true, material });
		}
	} catch (e) {
		console.error('[materials.js] Error creating material:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get materials by class
router.get('/class/:classId', async (req, res) => {
	try {
		const classId = req.params.classId;
		const { topic, author } = req.query;

		// สร้าง filter
		let filter = `class = "${classId}"`;
		if (topic) filter += ` && topic = "${topic}"`;
		if (author) filter += ` && author = "${author}"`;

		const materials = await pbAdmin.collection('materials').getFullList({
			filter,
			sort: '-created',
			expand: 'author,class,topic'
		});

		// แยก materials ตาม scheduled_for
		const now = new Date();
		const scheduled = materials.filter(m => m.scheduled_for && new Date(m.scheduled_for) > now);
		const published = materials.filter(m => !m.scheduled_for || new Date(m.scheduled_for) <= now);

		res.json({ 
			success: true, 
			materials: materials,
			published_materials: published,
			scheduled_materials: scheduled,
			total: materials.length
		});
	} catch (e) {
		console.error('Error fetching materials:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get materials for a student (only published materials they have access to)
router.get('/student/my-materials', pbAuth, async (req, res) => {
	try {
		const userId = req.user?.id;

		if (req.user.role !== 'student') {
			return res.status(403).json({ success: false, message: 'Students only' });
		}

		// ดึงคลาสที่นักเรียนลงทะเบียน
		const enrollments = await pbAdmin.collection('enrollments').getFullList({
			filter: `student = "${userId}" && status = "active"`
		});

		if (enrollments.length === 0) {
			return res.json({ success: true, materials: [] });
		}

		const classIds = enrollments.map(e => e.class);
		const classFilter = `class in ("${classIds.join('","')}")`;

		// ดึง materials ที่ published แล้ว
		const now = new Date().toISOString();
		const materials = await pbAdmin.collection('materials').getFullList({
			filter: `${classFilter} && (scheduled_for = "" || scheduled_for <= "${now}")`,
			expand: 'author,class,topic',
			sort: '-created'
		});

		// จัดกลุ่มตามคลาส
		const materialsByClass = {};
		materials.forEach(material => {
			const classInfo = material.expand?.class;
			if (classInfo) {
				if (!materialsByClass[classInfo.id]) {
					materialsByClass[classInfo.id] = {
						class: classInfo,
						materials: []
					};
				}
				materialsByClass[classInfo.id].materials.push(material);
			}
		});

		res.json({
			success: true,
			materials: materials,
			materials_by_class: Object.values(materialsByClass),
			total: materials.length
		});

	} catch (e) {
		console.error('Error fetching student materials:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get materials created by teacher
router.get('/teacher/my-materials', pbAuth, async (req, res) => {
	try {
		const userId = req.user?.id;

		if (req.user.role !== 'teacher') {
			return res.status(403).json({ success: false, message: 'Teachers only' });
		}

		const materials = await pbAdmin.collection('materials').getFullList({
			filter: `author = "${userId}"`,
			expand: 'class,topic',
			sort: '-created'
		});

		// แยกตาม status
		const now = new Date();
		const published = materials.filter(m => !m.scheduled_for || new Date(m.scheduled_for) <= now);
		const scheduled = materials.filter(m => m.scheduled_for && new Date(m.scheduled_for) > now);

		// จัดกลุ่มตามคลาส
		const materialsByClass = {};
		materials.forEach(material => {
			const classInfo = material.expand?.class;
			if (classInfo) {
				if (!materialsByClass[classInfo.id]) {
					materialsByClass[classInfo.id] = {
						class: classInfo,
						materials: []
					};
				}
				materialsByClass[classInfo.id].materials.push(material);
			}
		});

		res.json({
			success: true,
			materials: materials,
			published_materials: published,
			scheduled_materials: scheduled,
			materials_by_class: Object.values(materialsByClass),
			total: materials.length
		});

	} catch (e) {
		console.error('Error fetching teacher materials:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Get single material
router.get('/:id', async (req, res) => {
	try {
		const material = await pbAdmin.collection('materials').getOne(req.params.id, {
			expand: 'author,class'
		});
		res.json({ success: true, material });
	} catch (e) {
		console.error('Error fetching material:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Update material
router.put('/:id', pbAuth, async (req, res) => {
	try {
		const { title, description, file, links, topic, scheduled_for, youtubeUrl, otherLink } = req.body || {};
		
		const updateData = {};
		if (title) updateData.title = title;
		if (description !== undefined) updateData.description = description;
		if (topic) updateData.topic = topic;
		if (scheduled_for) updateData.scheduled_for = scheduled_for;
		
		// อัปเดต links
		if (links || youtubeUrl || otherLink) {
			updateData.links = JSON.stringify({
				youtubeUrl: youtubeUrl || '',
				otherLink: otherLink || '',
				customLinks: links || []
			});
		}
		
		if (file) updateData.file = file;

		const material = await pbAdmin.collection('materials').update(req.params.id, updateData);
		res.json({ success: true, material });
	} catch (e) {
		console.error('Error updating material:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Delete material
router.delete('/:id', pbAuth, async (req, res) => {
	try {
		const materialId = req.params.id;
		const userId = req.user?.id;

		// ตรวจสอบสิทธิ์
		if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
			return res.status(403).json({ success: false, message: 'Teacher access required' });
		}

		// ตรวจสอบเจ้าของ (ถ้าเป็น teacher)
		if (req.user.role === 'teacher') {
			const material = await pbAdmin.collection('materials').getOne(materialId);
			if (material.author !== userId) {
				return res.status(403).json({ success: false, message: 'You can only delete your own materials' });
			}
		}

		await pbAdmin.collection('materials').delete(materialId);
		res.json({ success: true, message: 'Material deleted successfully' });
	} catch (e) {
		console.error('Error deleting material:', e);
		res.status(500).json({ success: false, message: e?.message || String(e) });
	}
});

// Download/view material (with access tracking)
router.get('/:id/download', pbAuth, async (req, res) => {
	try {
		const materialId = req.params.id;
		const userId = req.user?.id;

		// ดึงข้อมูล material
		const material = await pbAdmin.collection('materials').getOne(materialId, {
			expand: 'class,author'
		});

		// ตรวจสอบ access สำหรับ student
		if (req.user.role === 'student') {
			// ตรวจสอบว่า student ลงทะเบียนในคลาสหรือไม่
			try {
				await pbAdmin.collection('enrollments').getFirstListItem(
					`student = "${userId}" && class = "${material.class}" && status = "active"`
				);
			} catch (enrollError) {
				return res.status(403).json({ 
					success: false, 
					message: 'You are not enrolled in this class' 
				});
			}

			// ตรวจสอบว่า material published แล้วหรือไม่
			if (material.scheduled_for) {
				const scheduledDate = new Date(material.scheduled_for);
				const now = new Date();
				if (scheduledDate > now) {
					return res.status(403).json({
						success: false,
						message: 'Material not yet available',
						available_at: material.scheduled_for
					});
				}
			}
		}

		// Track access (optional - will work even if collection doesn't exist)
		try {
			const downloadData = {
				material: materialId,
				user: userId,
				action: 'download',
				metadata: JSON.stringify({
					material_title: material.title,
					access_time: new Date().toISOString(),
					user_role: req.user.role
				})
			};
			
			await pbAdmin.collection('material_access').create(downloadData);
		} catch (trackError) {
			console.error('Access tracking skipped (collection might not exist):', trackError.message);
		}

		res.json({
			success: true,
			material: material,
			message: 'Material accessed successfully'
		});

	} catch (e) {
		console.error('Error accessing material:', e);
		res.status(500).json({ 
			success: false, 
			message: e?.message || String(e) 
		});
	}
});

// Get material statistics (for teachers)
router.get('/:id/statistics', pbAuth, async (req, res) => {
	try {
		const materialId = req.params.id;

		if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
			return res.status(403).json({ success: false, message: 'Teacher access required' });
		}

		const material = await pbAdmin.collection('materials').getOne(materialId, {
			expand: 'class,author'
		});

		// ตรวจสอบเจ้าของ
		if (req.user.role === 'teacher' && material.author !== req.user.id) {
			return res.status(403).json({ success: false, message: 'Access denied' });
		}

		try {
			// ดึงสถิติการเข้าถึง
			const accessLogs = await pbAdmin.collection('material_access').getFullList({
				filter: `material = "${materialId}"`,
				expand: 'user',
				sort: '-created'
			});

			const totalAccess = accessLogs.length;
			const uniqueUsers = [...new Set(accessLogs.map(log => log.user))].length;
			const downloads = accessLogs.filter(log => log.action === 'download').length;
			
			// จัดกลุ่มตาม user
			const userAccess = {};
			accessLogs.forEach(log => {
				if (!userAccess[log.user]) {
					userAccess[log.user] = {
						user: log.expand?.user,
						access_count: 0,
						last_access: null
					};
				}
				userAccess[log.user].access_count++;
				if (!userAccess[log.user].last_access || log.created > userAccess[log.user].last_access) {
					userAccess[log.user].last_access = log.created;
				}
			});

			// ดึงข้อมูลนักเรียนในคลาส
			const enrollments = await pbAdmin.collection('enrollments').getFullList({
				filter: `class = "${material.class}" && status = "active"`,
				expand: 'student'
			});

			const enrolledStudents = enrollments.length;
			const studentsAccessed = Object.values(userAccess).filter(ua => 
				ua.user?.role === 'student'
			).length;

			res.json({
				success: true,
				statistics: {
					material: material,
					total_access: totalAccess,
					unique_users: uniqueUsers,
					downloads: downloads,
					enrolled_students: enrolledStudents,
					students_accessed: studentsAccessed,
					access_rate: enrolledStudents > 0 ? (studentsAccessed / enrolledStudents * 100).toFixed(1) : 0,
					user_access: Object.values(userAccess),
					recent_access: accessLogs.slice(0, 10)
				}
			});

		} catch (accessError) {
			// ถ้าไม่มี collection material_access
			res.json({
				success: true,
				statistics: {
					material: material,
					message: 'Access tracking not available - material_access collection not found',
					basic_info: {
						title: material.title,
						created: material.created,
						author: material.expand?.author?.name || 'Unknown'
					}
				}
			});
		}

	} catch (e) {
		console.error('Error fetching material statistics:', e);
		res.status(500).json({ 
			success: false, 
			message: e?.message || String(e) 
		});
	}
});

// Search materials
router.get('/search', pbAuth, async (req, res) => {
	try {
		const { q, class: classId, topic, author, type } = req.query;
		const userId = req.user?.id;

		const filterParts = [];

		// Base filter สำหรับ students
		if (req.user.role === 'student') {
			const enrollments = await pbAdmin.collection('enrollments').getFullList({
				filter: `student = "${userId}" && status = "active"`
			});

			if (enrollments.length === 0) {
				return res.json({ success: true, materials: [] });
			}

			const classIds = enrollments.map(e => e.class);
			filterParts.push(`class in ("${classIds.join('","')}")`);

			// เฉพาะ published materials
			const now = new Date().toISOString();
			filterParts.push(`(scheduled_for = "" || scheduled_for <= "${now}")`);
		}

		// Search filters
		if (q) filterParts.push(`(title ~ "${q}" || description ~ "${q}")`);
		if (classId) filterParts.push(`class = "${classId}"`);
		if (topic) filterParts.push(`topic = "${topic}"`);
		if (author) filterParts.push(`author = "${author}"`);

		// Type filter
		if (type === 'files') filterParts.push(`files != ""`);
		else if (type === 'links') filterParts.push(`links != ""`);

		const filter = filterParts.join(' && ');

		const materials = await pbAdmin.collection('materials').getFullList({
			filter,
			expand: 'author,class,topic',
			sort: '-created'
		});

		res.json({
			success: true,
			materials: materials,
			total: materials.length,
			query: q,
			filters: { classId, topic, author, type }
		});

	} catch (e) {
		console.error('Error searching materials:', e);
		res.status(500).json({ 
			success: false, 
			message: e?.message || String(e) 
		});
	}
});

export default router;