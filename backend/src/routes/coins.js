import express from 'express';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงข้อมูลเหรียญของ user
router.get('/user/:userId/coins', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // ดึงข้อมูล user
    const user = await pbAdmin.collection('users').getOne(userId);
    
    // ดึงคะแนนรายละเอียดจาก points collection
    const points = await pbAdmin.collection('points').getList(1, 200, {
      filter: `student = "${userId}"`,
      expand: 'assignment,quiz,class',
      sort: '-earned_date'
    });
    
    // คำนวณสถิติ
    const stats = {
      totalCoins: user.coins || 0,
      totalPoints: 0,
      totalAssignments: 0,
      totalQuizzes: 0,
      recentEarnings: [],
      byClass: {},
      bySourceType: {}
    };
    
    // วิเคราะห์ points
    points.items.forEach(point => {
      stats.totalPoints += point.points;
      
      // นับตาม source type
      if (!stats.bySourceType[point.source_type]) {
        stats.bySourceType[point.source_type] = {
          count: 0,
          totalPoints: 0,
          totalCoins: 0
        };
      }
      stats.bySourceType[point.source_type].count++;
      stats.bySourceType[point.source_type].totalPoints += point.points;
      stats.bySourceType[point.source_type].totalCoins += point.points; // 1:1 ratio
      
      if (point.source_type === 'assignment') stats.totalAssignments++;
      if (point.source_type === 'quiz') stats.totalQuizzes++;
      
      // นับตาม class
      const className = point.expand?.class?.name || 'Unknown';
      if (!stats.byClass[className]) {
        stats.byClass[className] = {
          count: 0,
          totalPoints: 0,
          totalCoins: 0
        };
      }
      stats.byClass[className].count++;
      stats.byClass[className].totalPoints += point.points;
      stats.byClass[className].totalCoins += point.points;
    });
    
    // รายการล่าสุด 10 รายการ
    stats.recentEarnings = points.items.slice(0, 10).map(point => ({
      id: point.id,
      coins: point.points,
      sourceType: point.source_type,
      description: point.description,
      earnedDate: point.earned_date,
      assignment: point.expand?.assignment?.title,
      quiz: point.expand?.quiz?.title,
      className: point.expand?.class?.name
    }));
    
    res.json({
      success: true,
      userId,
      userInfo: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        coins: user.coins || 0
      },
      stats
    });
    
  } catch (error) {
    console.error('Error fetching user coins:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user coins',
      message: error.message
    });
  }
});

// ดึงข้อมูลเหรียญของ user ที่ล็อกอินอยู่
router.get('/my-coins', async (req, res) => {
  try {
    // สมมติว่ามี middleware ที่เก็บ user data ใน req.user
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }
    
    // redirect ไปที่ endpoint อื่น
    req.params.userId = userId;
    return router.handle(req, res);
    
  } catch (error) {
    console.error('Error fetching my coins:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch coins',
      message: error.message
    });
  }
});

// อัพเดตเหรียญของ user (สำหรับ admin/teacher)
router.post('/user/:userId/add-coins', async (req, res) => {
  try {
    const { userId } = req.params;
    const { amount, description = 'Manual coin addition', sourceType = 'manual' } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid amount'
      });
    }
    
    // ดึงข้อมูล user ปัจจุบัน
    const user = await pbAdmin.collection('users').getOne(userId);
    const currentCoins = user.coins || 0;
    const newCoins = currentCoins + Number(amount);
    
    // อัพเดต coins
    await pbAdmin.collection('users').update(userId, {
      coins: newCoins
    });
    
    // สร้าง points record
    try {
      const classes = await pbAdmin.collection('enrollments').getList(1, 1, {
        filter: `student = "${userId}"`
      });
      
      const classId = classes.items.length > 0 ? classes.items[0].class : null;
      
      await pbAdmin.collection('points').create({
        student: userId,
        class: classId,
        points: Number(amount),
        max_points: Number(amount),
        percentage: 100,
        source_type: sourceType,
        description: description,
        earned_date: new Date().toISOString(),
        is_bonus: sourceType === 'bonus'
      });
    } catch (pointsError) {
      console.warn('Could not create points record:', pointsError.message);
    }
    
    res.json({
      success: true,
      message: 'Coins added successfully',
      previousCoins: currentCoins,
      addedCoins: Number(amount),
      newCoins: newCoins
    });
    
  } catch (error) {
    console.error('Error adding coins:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add coins',
      message: error.message
    });
  }
});

// ดึง leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 10, classId } = req.query;
    
    let filter = 'coins > 0';
    
    // ถ้าระบุ classId ให้กรองเฉพาะนักเรียนในคลาสนั้น
    if (classId) {
      const enrollments = await pbAdmin.collection('enrollments').getList(1, 500, {
        filter: `class = "${classId}"`,
        fields: 'student'
      });
      
      if (enrollments.items.length > 0) {
        const studentIds = enrollments.items.map(e => e.student);
        filter += ` && id in ("${studentIds.join('","')}")`;
      } else {
        // ไม่มีนักเรียนในคลาส
        return res.json({
          success: true,
          leaderboard: [],
          classId
        });
      }
    }
    
    const users = await pbAdmin.collection('users').getList(1, Number(limit), {
      filter,
      sort: '-coins',
      fields: 'id,email,firstName,lastName,coins,role'
    });
    
    const leaderboard = users.items.map((user, index) => ({
      rank: index + 1,
      id: user.id,
      email: user.email,
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
      coins: user.coins || 0,
      role: user.role
    }));
    
    res.json({
      success: true,
      leaderboard,
      classId: classId || null,
      total: users.totalItems
    });
    
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch leaderboard',
      message: error.message
    });
  }
});

// ใช้เหรียญ (spend coins)
router.post('/user/:userId/spend-coins', async (req, res) => {
  try {
    const { userId } = req.params;
    const { amount, description = 'Coin spent', item } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid amount'
      });
    }
    
    // ดึงข้อมูล user
    const user = await pbAdmin.collection('users').getOne(userId);
    const currentCoins = user.coins || 0;
    
    if (currentCoins < amount) {
      return res.status(400).json({
        success: false,
        error: 'Insufficient coins',
        currentCoins,
        requestedAmount: amount
      });
    }
    
    const newCoins = currentCoins - Number(amount);
    
    // อัพเดต coins
    await pbAdmin.collection('users').update(userId, {
      coins: newCoins
    });
    
    res.json({
      success: true,
      message: 'Coins spent successfully',
      previousCoins: currentCoins,
      spentCoins: Number(amount),
      newCoins: newCoins,
      item: item || null
    });
    
  } catch (error) {
    console.error('Error spending coins:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to spend coins',
      message: error.message
    });
  }
});

export default router;