// backend/src/routes/grades.js
import express from 'express';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงข้อมูลคะแนนของห้องเรียน
router.get('/class/:classId', async (req, res) => {
  try {
    const { classId } = req.params;
    console.log('[grades] Fetching grades for classId:', classId);

    // ดึงข้อมูลนักเรียนในห้อง
    const enrollments = await pbAdmin.collection('enrollments').getFullList({
      filter: `class = "${classId}"`,
      expand: 'student',
      sort: 'created'
    });
    console.log('[grades] Found enrollments:', enrollments.length);

    const students = enrollments
      .filter(e => e.expand?.student)
      .map(e => {
        const s = e.expand.student;
        return {
          id: s.id,
          name: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email,
          email: s.email
        };
      });
    console.log('[grades] Students:', students.length);

    // ดึงข้อมูล assignments ในห้อง
    const assignments = await pbAdmin.collection('assignments').getFullList({
      filter: `class = "${classId}"`,
      sort: '-created'
    });
    console.log('[grades] Assignments:', assignments.length);

    // ดึงข้อมูล submissions สำหรับแต่ละ assignment (ทีละตัวเพื่อหลีกเลี่ยง auto-cancel)
    const assignData = [];
    for (const assign of assignments) {
      const submissions = await pbAdmin.collection('submissions').getFullList({
        filter: `assignment = "${assign.id}"`,
        fields: 'student,grade'
      });

      const scores = {};
      submissions.forEach(sub => {
        if (sub.student && sub.grade != null) {
          scores[sub.student] = Number(sub.grade) || 0;
        }
      });

      assignData.push({
        id: assign.id,
        title: assign.title,
        max: Number(assign.points) || 10,
        scores
      });
    }

    // ดึงข้อมูล quizzes ในห้อง
    const quizzes = await pbAdmin.collection('quizzes').getFullList({
      filter: `class = "${classId}"`,
      sort: '-created'
    });

    // ดึงข้อมูล quiz_attempts สำหรับแต่ละ quiz (ทีละตัวเพื่อหลีกเลี่ยง auto-cancel)
    const quizData = [];
    for (const quiz of quizzes) {
      const attempts = await pbAdmin.collection('quiz_attempts').getFullList({
        filter: `quiz = "${quiz.id}"`,
        sort: '-score',
        fields: 'student,score'
      });

      // เอาคะแนนสูงสุดของแต่ละคน
      const scores = {};
      attempts.forEach(att => {
        if (att.student && att.score != null) {
          const current = scores[att.student] || 0;
          scores[att.student] = Math.max(current, Number(att.score) || 0);
        }
      });

      quizData.push({
        id: quiz.id,
        title: quiz.title,
        max: Number(quiz.total_points) || 10,
        scores
      });
    }

    res.json({
      success: true,
      classId,
      students,
      assignSets: assignData,
      quizSets: quizData
    });

  } catch (error) {
    console.error('Error fetching grades:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch grades',
      message: error.message
    });
  }
});

export default router;
