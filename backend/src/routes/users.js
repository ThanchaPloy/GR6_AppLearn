import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import pbAuth from '../middlewares/pbAuth.js';
import pbAdmin from '../pbAdminClient.js';
import { requireAuth, requireTeacher } from '../middlewares/requireAuth.js';

const router = express.Router();
const uploadDir = path.join(process.cwd(), 'backend', 'tmp_uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`),
});
const upload = multer({ storage });

router.get('/profile', pbAuth, async (req, res) => {
  try {
    const r = await pbAdmin.collection('users').getOne(req.user.id);
    res.json({ success: true, user: { id: r.id, email: r.email, name: r.name, avatar: r.avatar } });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load profile' });
  }
});

router.put('/profile', pbAuth, async (req, res) => {
  try {
    const { name } = req.body || {};
    const u = await pbAdmin.collection('users').update(req.user.id, { name });
    res.json({ success: true, message: 'Profile updated', user: { id: u.id, email: u.email, name: u.name, avatar: u.avatar } });
  } catch (e) {
    res.status(400).json({ success: false, message: e?.message || 'Update failed' });
  }
});

router.post('/avatar', pbAuth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const form = { avatar: fs.createReadStream(req.file.path) };
    const u = await pbAdmin.collection('users').update(req.user.id, form);
    fs.unlink(req.file.path, () => {});
    res.json({ success: true, message: 'Avatar updated', user: { id: u.id, email: u.email, name: u.name, avatar: u.avatar } });
  } catch (e) {
    res.status(400).json({ success: false, message: e?.message || 'Avatar upload failed' });
  }
});

// === Students & Teachers Management ===

// Get all students (teacher only)
router.get('/students', requireAuth, requireTeacher, async (req, res) => {
  try {
    const students = await pbAdmin.collection('students').getFullList({ sort: '-created' });
    const formatted = students.map(s => ({ 
      id: s.id, name: s.name, email: s.email, student_id: s.student_id, created: s.created 
    }));
    res.json({ success: true, students: formatted });
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || String(e) });
  }
});

// Get all teachers 
router.get('/teachers', requireAuth, async (req, res) => {
  try {
    const teachers = await pbAdmin.collection('teachers').getFullList({ sort: '-created' });
    const formatted = teachers.map(t => ({ 
      id: t.id, name: t.name, email: t.email, created: t.created 
    }));
    res.json({ success: true, teachers: formatted });
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || String(e) });
  }
});

// Get student by ID
router.get('/students/:id', requireAuth, async (req, res) => {
  try {
    const student = await pbAdmin.collection('students').getOne(req.params.id);
    res.json({ success: true, student: { 
      id: student.id, name: student.name, email: student.email, 
      student_id: student.student_id, created: student.created 
    }});
  } catch (e) {
    res.status(404).json({ success: false, message: 'Student not found' });
  }
});

// Create student (for demo/testing)
router.post('/students', async (req, res) => {
  try {
    const { name, email, student_id, password } = req.body || {};
    if (!name || !email || !student_id) {
      return res.status(400).json({ success: false, message: 'Name, email, and student_id required' });
    }
    
    // Check duplicates
    try {
      await pbAdmin.collection('students').getFirstListItem(`email = "${email}" || student_id = "${student_id}"`);
      return res.status(409).json({ success: false, message: 'Email or Student ID already exists' });
    } catch (e) { /* not found = good */ }
    
    const student = await pbAdmin.collection('students').create({
      name: name.trim(), email: email.trim().toLowerCase(), 
      student_id: student_id.trim(), password: password || 'password123', 
      created: new Date().toISOString()
    });
    
    res.status(201).json({ success: true, student: { 
      id: student.id, name: student.name, email: student.email, 
      student_id: student.student_id, created: student.created 
    }, message: 'Student created' });
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || String(e) });
  }
});

// Create teacher (for demo/testing)
router.post('/teachers', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email required' });
    }
    
    // Check duplicates
    try {
      await pbAdmin.collection('teachers').getFirstListItem(`email = "${email}"`);
      return res.status(409).json({ success: false, message: 'Email already exists' });
    } catch (e) { /* not found = good */ }
    
    const teacher = await pbAdmin.collection('teachers').create({
      name: name.trim(), email: email.trim().toLowerCase(), 
      password: password || 'password123', created: new Date().toISOString()
    });
    
    res.status(201).json({ success: true, teacher: { 
      id: teacher.id, name: teacher.name, email: teacher.email, created: teacher.created 
    }, message: 'Teacher created' });
  } catch (e) {
    res.status(500).json({ success: false, message: e?.message || String(e) });
  }
});

export default router;