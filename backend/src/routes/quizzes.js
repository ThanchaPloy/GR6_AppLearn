// backend/src/routes/quizzes.js
import express from 'express';
import pbAuth from '../middlewares/pbAuth.js';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงรายการควิซทั้งหมด (สำหรับนักเรียนและครู)
router.get('/', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { class_id, status = 'published' } = req.query;
    
    // สร้าง filter
    let filter = '';
    if (class_id) {
      filter = `class = "${class_id}"`;
    }
    
    if (req.user.role === 'student') {
      // นักเรียนเห็นเฉพาะควิซที่ published
      filter = filter ? `${filter} && status = "published"` : 'status = "published"';
    } else if (req.user.role === 'teacher') {
      // ครูเห็นได้ทุกสถานะ แต่เฉพาะของตัวเอง
      filter = filter ? `${filter} && author = "${userId}"` : `author = "${userId}"`;
      if (status !== 'all') {
        filter += ` && status = "${status}"`;
      }
    }

    const quizzes = await pbAdmin.collection('quizzes').getFullList({
      filter,
      expand: 'class,author,topic',
      sort: '-created'
    });

    // สำหรับนักเรียน เพิ่มข้อมูลการทำควิซ
    if (req.user.role === 'student') {
      const enrichedQuizzes = await Promise.all(quizzes.map(async (quiz) => {
        const attempts = await pbAdmin.collection('quiz_attempts').getFullList({
          filter: `quiz = "${quiz.id}" && student = "${userId}"`,
          sort: '-created'
        });

        const bestAttempt = attempts.length > 0 ? 
          attempts.reduce((best, current) => 
            current.score > best.score ? current : best
          ) : null;

        return {
          ...quiz,
          student_attempts: attempts.length,
          max_attempts: quiz.max_attempts || 999,
          best_score: bestAttempt?.score || 0,
          max_score: quiz.points,
          last_attempt: attempts[0] || null,
          can_retake: !quiz.max_attempts || attempts.length < quiz.max_attempts
        };
      }));

      res.json({
        success: true,
        quizzes: enrichedQuizzes
      });
    } else {
      res.json({
        success: true,
        quizzes
      });
    }

  } catch (error) {
    console.error('Get quizzes error:', error);
    res.status(500).json({
      error: 'Failed to get quizzes',
      message: error.message
    });
  }
});

// ดึงข้อมูลควิซเฉพาะ (รวมคำถาม)
router.get('/:id', pbAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const quiz = await pbAdmin.collection('quizzes').getOne(id, {
      expand: 'class,author,topic'
    });

    // ตรวจสอบสิทธิ์
    if (req.user.role === 'student' && quiz.status !== 'published') {
      return res.status(403).json({ error: 'Quiz not available' });
    }

    if (req.user.role === 'teacher' && quiz.author !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // ดึงคำถาม
    const questions = await pbAdmin.collection('questions').getFullList({
      filter: `quiz = "${id}"`,
      sort: 'order,created'
    });

    // สำหรับนักเรียน ซ่อนเฉลยและรีเซ็ตลำดับคำถาม
    if (req.user.role === 'student') {
      const studentQuestions = questions.map(q => {
        const cleanQuestion = {
          id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          options: q.options,
          points: q.points,
          order: q.order
        };
        
        // Shuffle options สำหรับ multiple choice (ถ้าต้องการ)
        if (quiz.randomize_questions && q.question_type === 'multiple_choice' && q.options) {
          cleanQuestion.options = [...q.options].sort(() => Math.random() - 0.5);
        }
        
        return cleanQuestion;
      });

      // ดึงข้อมูลการทำของนักเรียน
      const attempts = await pbAdmin.collection('quiz_attempts').getFullList({
        filter: `quiz = "${id}" && student = "${userId}"`,
        sort: '-created'
      });

      res.json({
        success: true,
        quiz: {
          ...quiz,
          questions: studentQuestions,
          student_attempts: attempts.length,
          max_attempts: quiz.max_attempts || 999,
          can_retake: !quiz.max_attempts || attempts.length < quiz.max_attempts,
          last_attempt: attempts[0] || null
        }
      });
    } else {
      // ครูเห็นทุกอย่าง
      res.json({
        success: true,
        quiz: {
          ...quiz,
          questions
        }
      });
    }

  } catch (error) {
    console.error('Get quiz error:', error);
    res.status(500).json({
      error: 'Failed to get quiz',
      message: error.message
    });
  }
});

// สร้างการทำควิซใหม่ (นักเรียนเริ่มทำ)
router.post('/:id/start', pbAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Students only' });
    }

    const quiz = await pbAdmin.collection('quizzes').getOne(id);
    
    if (quiz.status !== 'published') {
      return res.status(403).json({ error: 'Quiz not available' });
    }

    // ตรวจสอบจำนวนครั้งที่ทำได้
    const attempts = await pbAdmin.collection('quiz_attempts').getFullList({
      filter: `quiz = "${id}" && student = "${userId}"`
    });

    if (quiz.max_attempts && attempts.length >= quiz.max_attempts) {
      return res.status(400).json({ 
        error: 'Maximum attempts reached',
        attempts: attempts.length,
        max_attempts: quiz.max_attempts
      });
    }

    // ตรวจสอบว่ามีการทำที่ยังไม่เสร็จสิ้น
    const inProgressAttempt = attempts.find(a => a.status === 'in_progress');
    if (inProgressAttempt) {
      return res.json({
        success: true,
        attempt: inProgressAttempt,
        message: 'Resuming existing attempt'
      });
    }

    // สร้างการทำใหม่
    const attemptData = {
      quiz: id,
      student: userId,
      answers: {},
      started_at: new Date().toISOString(),
      status: 'in_progress',
      attempt_number: attempts.length + 1,
      score: 0,
      max_score: quiz.points || 0
    };

    const newAttempt = await pbAdmin.collection('quiz_attempts').create(attemptData);

    res.json({
      success: true,
      attempt: newAttempt,
      message: 'Quiz attempt started'
    });

  } catch (error) {
    console.error('Start quiz error:', error);
    res.status(500).json({
      error: 'Failed to start quiz',
      message: error.message
    });
  }
});

// บันทึกคำตอบ (ระหว่างทำ)
router.put('/attempts/:attemptId/answer', pbAuth, async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { question_id, answer } = req.body;
    const userId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Students only' });
    }

    const attempt = await pbAdmin.collection('quiz_attempts').getOne(attemptId);
    
    if (attempt.student !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (attempt.status !== 'in_progress') {
      return res.status(400).json({ error: 'Quiz attempt is not in progress' });
    }

    // อัปเดตคำตอบ
    const updatedAnswers = {
      ...attempt.answers,
      [question_id]: {
        answer,
        answered_at: new Date().toISOString()
      }
    };

    await pbAdmin.collection('quiz_attempts').update(attemptId, {
      answers: updatedAnswers
    });

    res.json({
      success: true,
      message: 'Answer saved'
    });

  } catch (error) {
    console.error('Save answer error:', error);
    res.status(500).json({
      error: 'Failed to save answer',
      message: error.message
    });
  }
});

// ส่งควิซ (เสร็จสิ้น)
router.post('/attempts/:attemptId/submit', pbAuth, async (req, res) => {
  try {
    const { attemptId } = req.params;
    const userId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Students only' });
    }

    const attempt = await pbAdmin.collection('quiz_attempts').getOne(attemptId);
    
    if (attempt.student !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (attempt.status !== 'in_progress') {
      return res.status(400).json({ error: 'Quiz attempt is not in progress' });
    }

    // ดึงควิซและคำถาม
    const quiz = await pbAdmin.collection('quizzes').getOne(attempt.quiz);
    const questions = await pbAdmin.collection('questions').getFullList({
      filter: `quiz = "${attempt.quiz}"`,
      sort: 'order,created'
    });

    // คำนวณคะแนน
    let totalScore = 0;
    const gradedAnswers = {};

    questions.forEach(question => {
      const userAnswer = attempt.answers[question.id];
      if (userAnswer) {
        let isCorrect = false;
        let score = 0;

        if (question.question_type === 'multiple_choice' || question.question_type === 'true_false') {
          isCorrect = userAnswer.answer === question.correct_answer;
          score = isCorrect ? question.points : 0;
        } else if (question.question_type === 'short_answer') {
          // Auto-grade สำหรับคำตอบสั้น (อาจต้องการการตรวจสอบแบบ manual)
          const userAnswerText = userAnswer.answer?.toLowerCase().trim() || '';
          const correctAnswerText = question.correct_answer?.toLowerCase().trim() || '';
          isCorrect = userAnswerText === correctAnswerText;
          score = isCorrect ? question.points : 0;
        }
        // essay questions ต้อง manual grade ทีหลัง

        gradedAnswers[question.id] = {
          ...userAnswer,
          is_correct: isCorrect,
          score,
          max_score: question.points
        };

        totalScore += score;
      }
    });

    // คำนวณเวลาที่ใช้
    const startTime = new Date(attempt.started_at);
    const endTime = new Date();
    const timeTakenMinutes = Math.round((endTime - startTime) / (1000 * 60));

    // อัปเดตการทำควิซ
    const submittedAttempt = await pbAdmin.collection('quiz_attempts').update(attemptId, {
      status: 'submitted',
      submitted_at: endTime.toISOString(),
      score: totalScore,
      max_score: quiz.points,
      time_taken_minutes: timeTakenMinutes,
      answers: gradedAnswers
    });

    // เพิ่มเหรียญให้นักเรียน (ถ้าได้คะแนนผ่าน)
    const passingPercentage = 70; // 70% ถึงจะได้เหรียญ
    const scorePercentage = (totalScore / quiz.points) * 100;
    
    if (scorePercentage >= passingPercentage) {
      try {
        const coinReward = Math.floor(totalScore * 10); // 10 เหรียญต่อคะแนน
        
        // เพิ่มเหรียญผ่าน students API
        const studentRecord = await pbAdmin.collection('students')
          .getFirstListItem(`user = "${userId}"`)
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
                reason: `Quiz completion: ${quiz.title}`,
                quiz_id: quiz.id,
                score: totalScore,
                max_score: quiz.points,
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
        // ไม่ให้ล้มเหลวเพราะเหรียญ
      }
    }

    res.json({
      success: true,
      attempt: submittedAttempt,
      score: totalScore,
      max_score: quiz.points,
      percentage: Math.round(scorePercentage),
      passed: scorePercentage >= passingPercentage,
      time_taken: timeTakenMinutes,
      coin_reward: scorePercentage >= passingPercentage ? Math.floor(totalScore * 10) : 0
    });

  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({
      error: 'Failed to submit quiz',
      message: error.message
    });
  }
});

// ดึงผลลัพธ์การทำควิซ
router.get('/attempts/:attemptId', pbAuth, async (req, res) => {
  try {
    const { attemptId } = req.params;
    const userId = req.user.id;

    const attempt = await pbAdmin.collection('quiz_attempts').getOne(attemptId, {
      expand: 'quiz,student'
    });

    // ตรวจสอบสิทธิ์
    if (req.user.role === 'student' && attempt.student !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (req.user.role === 'teacher') {
      const quiz = await pbAdmin.collection('quizzes').getOne(attempt.quiz);
      if (quiz.author !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }
    }

    res.json({
      success: true,
      attempt
    });

  } catch (error) {
    console.error('Get quiz attempt error:', error);
    res.status(500).json({
      error: 'Failed to get quiz attempt',
      message: error.message
    });
  }
});

// ดึงสถิติควิซสำหรับครู
router.get('/:id/statistics', pbAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (req.user.role !== 'teacher') {
      return res.status(403).json({ error: 'Teachers only' });
    }

    const quiz = await pbAdmin.collection('quizzes').getOne(id);
    if (quiz.author !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const attempts = await pbAdmin.collection('quiz_attempts').getFullList({
      filter: `quiz = "${id}"`,
      expand: 'student'
    });

    const completedAttempts = attempts.filter(a => a.status === 'submitted');
    const scores = completedAttempts.map(a => a.score);
    
    const statistics = {
      total_attempts: attempts.length,
      completed_attempts: completedAttempts.length,
      average_score: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
      highest_score: scores.length > 0 ? Math.max(...scores) : 0,
      lowest_score: scores.length > 0 ? Math.min(...scores) : 0,
      pass_rate: completedAttempts.length > 0 ? 
        (completedAttempts.filter(a => (a.score / a.max_score) * 100 >= 70).length / completedAttempts.length) * 100 : 0,
      attempts: completedAttempts
    };

    res.json({
      success: true,
      statistics
    });

  } catch (error) {
    console.error('Get quiz statistics error:', error);
    res.status(500).json({
      error: 'Failed to get quiz statistics',
      message: error.message
    });
  }
});

export default router;