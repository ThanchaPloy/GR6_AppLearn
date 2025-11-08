// backend/src/routes/members.js
import express from 'express';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงข้อมูลสมาชิกในห้องเรียน (teachers + students)
router.get('/class/:classId', async (req, res) => {
  try {
    const { classId } = req.params;

    // ดึงข้อมูล class
    const classRecord = await pbAdmin.collection('classes').getOne(classId, {
      expand: 'teacher'
    });

    const teachers = [];
    if (classRecord.expand?.teacher) {
      const t = classRecord.expand.teacher;
      teachers.push({
        id: t.id,
        name: `${t.firstName || ''} ${t.lastName || ''}`.trim() || t.email,
        email: t.email,
        role: 'teacher'
      });
    }

    // ดึงข้อมูล enrollments (นักเรียนในห้อง)
    const enrollments = await pbAdmin.collection('enrollments').getFullList({
      filter: `class = "${classId}"`,
      expand: 'student',
      sort: 'created'
    });

    const students = enrollments
      .filter(e => e.expand?.student)
      .map(e => {
        const s = e.expand.student;
        return {
          id: s.id,
          name: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email,
          email: s.email,
          role: 'student'
        };
      });

    res.json({
      success: true,
      classId,
      teachers,
      students
    });

  } catch (error) {
    console.error('Error fetching members:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch members',
      message: error.message
    });
  }
});

export default router;
