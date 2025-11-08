import express from 'express';
import PocketBase from 'pocketbase';

const router = express.Router();
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

// ดึงคะแนนรวมของนักเรียนแต่ละคน
router.get('/student-points/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    const { classId } = req.query;
    
    let filter = `student = "${studentId}"`;
    if (classId) {
      filter += ` && class = "${classId}"`;
    }
    
    // ดึงคะแนนทั้งหมดของนักเรียน
    const points = await pb.collection('points').getList(1, 200, {
      filter,
      expand: 'assignment,quiz,class',
      sort: '-earned_date'
    });
    
    // คำนวณสถิติ
    const stats = {
      totalPoints: 0,
      totalMaxPoints: 0,
      assignmentCount: 0,
      quizCount: 0,
      averagePercentage: 0,
      byClass: {},
      bySourceType: {},
      recentPoints: []
    };
    
    points.items.forEach(point => {
      stats.totalPoints += point.points;
      stats.totalMaxPoints += point.max_points;
      
      // นับตาม source type
      if (!stats.bySourceType[point.source_type]) {
        stats.bySourceType[point.source_type] = {
          count: 0,
          totalPoints: 0,
          totalMaxPoints: 0
        };
      }
      stats.bySourceType[point.source_type].count++;
      stats.bySourceType[point.source_type].totalPoints += point.points;
      stats.bySourceType[point.source_type].totalMaxPoints += point.max_points;
      
      if (point.source_type === 'assignment') stats.assignmentCount++;
      if (point.source_type === 'quiz') stats.quizCount++;
      
      // นับตาม class
      const className = point.expand?.class?.name || 'Unknown';
      if (!stats.byClass[className]) {
        stats.byClass[className] = {
          count: 0,
          totalPoints: 0,
          totalMaxPoints: 0,
          percentage: 0
        };
      }
      stats.byClass[className].count++;
      stats.byClass[className].totalPoints += point.points;
      stats.byClass[className].totalMaxPoints += point.max_points;
    });
    
    // คำนวณ percentage
    stats.averagePercentage = stats.totalMaxPoints > 0 
      ? Math.round((stats.totalPoints / stats.totalMaxPoints) * 100) 
      : 0;
      
    Object.keys(stats.byClass).forEach(className => {
      const classStats = stats.byClass[className];
      classStats.percentage = classStats.totalMaxPoints > 0 
        ? Math.round((classStats.totalPoints / classStats.totalMaxPoints) * 100) 
        : 0;
    });
    
    // คะแนนล่าสุด 10 รายการ
    stats.recentPoints = points.items.slice(0, 10).map(point => ({
      id: point.id,
      points: point.points,
      maxPoints: point.max_points,
      percentage: point.percentage,
      sourceType: point.source_type,
      description: point.description,
      earnedDate: point.earned_date,
      assignment: point.expand?.assignment?.title,
      quiz: point.expand?.quiz?.title,
      class: point.expand?.class?.name
    }));
    
    res.json({
      success: true,
      studentId,
      stats,
      allPoints: points.items.map(point => ({
        id: point.id,
        points: point.points,
        maxPoints: point.max_points,
        percentage: point.percentage,
        sourceType: point.source_type,
        description: point.description,
        earnedDate: point.earned_date,
        isBonus: point.is_bonus,
        isPenalty: point.is_penalty,
        assignment: point.expand?.assignment,
        quiz: point.expand?.quiz,
        class: point.expand?.class
      }))
    });
    
  } catch (error) {
    console.error('Error fetching student points:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch student points',
      message: error.message
    });
  }
});

// ดึงคะแนนของนักเรียนทั้งหมดในคลาส
router.get('/class-points/:classId', async (req, res) => {
  try {
    const { classId } = req.params;
    const { sortBy = 'totalPoints', order = 'desc' } = req.query;
    
    // ดึงคะแนนทั้งหมดในคลาส
    const points = await pb.collection('points').getList(1, 500, {
      filter: `class = "${classId}"`,
      expand: 'student,assignment,quiz'
    });
    
    // รวมคะแนนตามนักเรียน
    const studentPoints = {};
    
    points.items.forEach(point => {
      const student = point.expand?.student;
      if (!student) return;
      
      if (!studentPoints[student.id]) {
        studentPoints[student.id] = {
          student: {
            id: student.id,
            email: student.email,
            firstName: student.firstName,
            lastName: student.lastName,
            role: student.role
          },
          totalPoints: 0,
          totalMaxPoints: 0,
          assignmentCount: 0,
          quizCount: 0,
          percentage: 0,
          points: []
        };
      }
      
      const studentData = studentPoints[student.id];
      studentData.totalPoints += point.points;
      studentData.totalMaxPoints += point.max_points;
      
      if (point.source_type === 'assignment') studentData.assignmentCount++;
      if (point.source_type === 'quiz') studentData.quizCount++;
      
      studentData.points.push({
        id: point.id,
        points: point.points,
        maxPoints: point.max_points,
        percentage: point.percentage,
        sourceType: point.source_type,
        description: point.description,
        earnedDate: point.earned_date,
        assignment: point.expand?.assignment?.title,
        quiz: point.expand?.quiz?.title
      });
    });
    
    // คำนวณ percentage และเรียงลำดับ
    const studentList = Object.values(studentPoints).map(studentData => {
      studentData.percentage = studentData.totalMaxPoints > 0 
        ? Math.round((studentData.totalPoints / studentData.totalMaxPoints) * 100) 
        : 0;
      return studentData;
    });
    
    // เรียงลำดับ
    studentList.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'totalPoints':
          aValue = a.totalPoints;
          bValue = b.totalPoints;
          break;
        case 'percentage':
          aValue = a.percentage;
          bValue = b.percentage;
          break;
        case 'name':
          aValue = `${a.student.firstName} ${a.student.lastName}`;
          bValue = `${b.student.firstName} ${b.student.lastName}`;
          break;
        case 'email':
          aValue = a.student.email;
          bValue = b.student.email;
          break;
        default:
          aValue = a.totalPoints;
          bValue = b.totalPoints;
      }
      
      if (order === 'desc') {
        return typeof aValue === 'string' ? bValue.localeCompare(aValue) : bValue - aValue;
      } else {
        return typeof aValue === 'string' ? aValue.localeCompare(bValue) : aValue - bValue;
      }
    });
    
    // สถิติของคลาส
    const classStats = {
      totalStudents: studentList.length,
      averagePoints: studentList.length > 0 
        ? Math.round(studentList.reduce((sum, s) => sum + s.totalPoints, 0) / studentList.length)
        : 0,
      averagePercentage: studentList.length > 0 
        ? Math.round(studentList.reduce((sum, s) => sum + s.percentage, 0) / studentList.length)
        : 0,
      highestPoints: studentList.length > 0 ? studentList[0].totalPoints : 0,
      lowestPoints: studentList.length > 0 ? studentList[studentList.length - 1].totalPoints : 0
    };
    
    res.json({
      success: true,
      classId,
      classStats,
      students: studentList
    });
    
  } catch (error) {
    console.error('Error fetching class points:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch class points',
      message: error.message
    });
  }
});

// เพิ่มคะแนนใหม่ (สำหรับครู)
router.post('/add-points', async (req, res) => {
  try {
    const { 
      studentId, 
      classId, 
      points, 
      maxPoints, 
      sourceType = 'manual',
      description,
      assignmentId,
      quizId,
      isBonus = false,
      isPenalty = false
    } = req.body;
    
    if (!studentId || !classId || points === undefined || maxPoints === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: studentId, classId, points, maxPoints'
      });
    }
    
    const pointsData = {
      student: studentId,
      class: classId,
      points: Number(points),
      max_points: Number(maxPoints),
      percentage: Math.round((Number(points) / Number(maxPoints)) * 100),
      source_type: sourceType,
      description: description || `${sourceType} points`,
      earned_date: new Date().toISOString(),
      is_bonus: isBonus,
      is_penalty: isPenalty
    };
    
    if (assignmentId) pointsData.assignment = assignmentId;
    if (quizId) pointsData.quiz = quizId;
    
    const newPoints = await pb.collection('points').create(pointsData);
    
    res.json({
      success: true,
      message: 'Points added successfully',
      points: newPoints
    });
    
  } catch (error) {
    console.error('Error adding points:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add points',
      message: error.message
    });
  }
});

// ลบคะแนน
router.delete('/points/:pointId', async (req, res) => {
  try {
    const { pointId } = req.params;
    
    await pb.collection('points').delete(pointId);
    
    res.json({
      success: true,
      message: 'Points deleted successfully'
    });
    
  } catch (error) {
    console.error('Error deleting points:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete points',
      message: error.message
    });
  }
});

// อัพเดตคะแนน
router.put('/points/:pointId', async (req, res) => {
  try {
    const { pointId } = req.params;
    const updateData = { ...req.body };
    
    // คำนวณ percentage ใหม่ถ้ามีการเปลี่ยน points หรือ max_points
    if (updateData.points !== undefined || updateData.max_points !== undefined) {
      const currentPoint = await pb.collection('points').getOne(pointId);
      const newPoints = updateData.points !== undefined ? Number(updateData.points) : currentPoint.points;
      const newMaxPoints = updateData.max_points !== undefined ? Number(updateData.max_points) : currentPoint.max_points;
      updateData.percentage = Math.round((newPoints / newMaxPoints) * 100);
    }
    
    const updatedPoints = await pb.collection('points').update(pointId, updateData);
    
    res.json({
      success: true,
      message: 'Points updated successfully',
      points: updatedPoints
    });
    
  } catch (error) {
    console.error('Error updating points:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update points',
      message: error.message
    });
  }
});

export default router;