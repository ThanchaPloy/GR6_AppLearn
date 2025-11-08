// backend/src/routes/dashboard.js
import express from 'express';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงข้อมูล Dashboard สำหรับห้องเรียน
router.get('/class/:classId', async (req, res) => {
  try {
    const { classId } = req.params;
    console.log('[dashboard] Fetching dashboard data for classId:', classId);

    // 1. ดึงข้อมูลนักเรียนในห้อง
    const enrollments = await pbAdmin.collection('enrollments').getFullList({
      filter: `class = "${classId}"`,
      expand: 'student',
      sort: 'created'
    });
    console.log('[dashboard] Found enrollments:', enrollments.length);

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

    if (students.length === 0) {
      return res.json({
        success: true,
        classId,
        overview: {
          students: 0,
          avgAssign: 0,
          avgQuiz: 0,
          avgAttendance: 0,
          submit: 0
        },
        studentProgress: []
      });
    }

    // 2. ดึงข้อมูล assignments
    const assignments = await pbAdmin.collection('assignments').getFullList({
      filter: `class = "${classId}"`,
      sort: '-created'
    });
    console.log('[dashboard] Assignments:', assignments.length);

    // 3. ดึงข้อมูล submissions
    const assignmentIds = assignments.map(a => a.id);
    let submissions = [];
    if (assignmentIds.length > 0) {
      const filter = assignmentIds.map(id => `assignment = "${id}"`).join(' || ');
      submissions = await pbAdmin.collection('submissions').getFullList({
        filter,
        fields: 'student,assignment,grade,status'
      });
    }
    console.log('[dashboard] Submissions:', submissions.length);

    // 4. ดึงข้อมูล quizzes
    const quizzes = await pbAdmin.collection('quizzes').getFullList({
      filter: `class = "${classId}"`,
      sort: '-created'
    });
    console.log('[dashboard] Quizzes:', quizzes.length);

    // 5. ดึงข้อมูล quiz_attempts
    const quizIds = quizzes.map(q => q.id);
    let quizAttempts = [];
    if (quizIds.length > 0) {
      const filter = quizIds.map(id => `quiz = "${id}"`).join(' || ');
      quizAttempts = await pbAdmin.collection('quiz_attempts').getFullList({
        filter,
        fields: 'student,quiz,score,total_points',
        sort: '-score'
      });
    }
    console.log('[dashboard] Quiz attempts:', quizAttempts.length);

    // 6. คำนวณข้อมูลแต่ละนักเรียน
    const studentProgress = students.map(student => {
      // คำนวณ Assignment score (average % จากงานที่ส่งแล้ว)
      const studentSubmissions = submissions.filter(sub => sub.student === student.id);
      let assignmentScore = 0;
      if (studentSubmissions.length > 0) {
        const totalAssignScore = studentSubmissions.reduce((sum, sub) => {
          const assignment = assignments.find(a => a.id === sub.assignment);
          const maxScore = Number(assignment?.points) || 10;
          const grade = Number(sub.grade) || 0;
          return sum + (grade / maxScore) * 100;
        }, 0);
        // หารด้วยจำนวนงานที่ส่งจริง ไม่ใช่จำนวนงานทั้งหมด
        assignmentScore = Math.min(100, Math.round(totalAssignScore / studentSubmissions.length));
      }

      // คำนวณ Quiz score (average % จากคะแนนสูงสุดของแต่ละควิซที่ทำ)
      let quizScore = 0;
      if (quizzes.length > 0) {
        const quizScores = [];
        quizzes.forEach(quiz => {
          const attempts = quizAttempts.filter(att => att.student === student.id && att.quiz === quiz.id);
          if (attempts.length > 0) {
            const maxAttempt = attempts.reduce((max, att) => 
              (Number(att.score) > Number(max.score)) ? att : max
            , attempts[0]);
            
            const totalPoints = Number(maxAttempt.total_points) || Number(quiz.total_points) || 10;
            const score = Number(maxAttempt.score) || 0;
            quizScores.push(Math.min(100, (score / totalPoints) * 100));
          }
        });
        
        // หารด้วยจำนวนควิซที่ทำจริง
        if (quizScores.length > 0) {
          quizScore = Math.min(100, Math.round(quizScores.reduce((sum, s) => sum + s, 0) / quizScores.length));
        }
      }

      // คำนวณ Attendance (ใช้ข้อมูลจาก calendar_events หรือ meetings)
      // TODO: Implement attendance calculation from calendar_events/meetings
      // สำหรับตอนนี้ใช้ค่า default 100%
      const attendance = 100;

      // คำนวณ Average % (ไม่เกิน 100)
      const avg = Math.min(100, Math.round((assignmentScore + quizScore + attendance) / 3));

      return {
        id: student.id,
        name: student.name,
        email: student.email,
        attendance,
        assignment: Math.min(100, assignmentScore),
        quiz: Math.min(100, quizScore),
        avg: Math.min(100, avg)
      };
    });

    // 7. คำนวณ Overview statistics
    const n = students.length;
    const avgAssign = n > 0 
      ? Math.min(100, Math.round(studentProgress.reduce((sum, s) => sum + s.assignment, 0) / n))
      : 0;
    const avgQuiz = n > 0
      ? Math.min(100, Math.round(studentProgress.reduce((sum, s) => sum + s.quiz, 0) / n))
      : 0;
    const avgAttendance = n > 0
      ? Math.min(100, Math.round(studentProgress.reduce((sum, s) => sum + s.attendance, 0) / n))
      : 0;
    
    // คำนวณ submission rate (% ของ assignments ที่มี submission)
    const totalPossibleSubmissions = students.length * assignments.length;
    const actualSubmissions = submissions.filter(sub => sub.status === 'submitted' || sub.status === 'graded').length;
    const submit = totalPossibleSubmissions > 0 
      ? Math.min(100, Math.round((actualSubmissions / totalPossibleSubmissions) * 100))
      : 0;

    const overview = {
      students: n,
      avgAssign,
      avgQuiz,
      avgAttendance,
      submit
    };

    res.json({
      success: true,
      classId,
      overview,
      studentProgress
    });

  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dashboard data',
      message: error.message
    });
  }
});

export default router;
