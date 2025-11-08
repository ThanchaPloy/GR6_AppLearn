import pbAdmin from '../pbAdminClient.js';

// Middleware สำหรับตรวจสอบ custom token (students/teachers)
export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace('Bearer ', '') : null;
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    // Parse custom token
    const tokenParts = token.split('_');
    if (tokenParts.length < 3) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token format'
      });
    }
    
    const userType = tokenParts[0];
    const userId = tokenParts[1];
    
    let user;
    try {
      if (userType === 'student') {
        user = await pbAdmin.collection('students').getOne(userId);
        user.type = 'student';
      } else if (userType === 'teacher') {
        user = await pbAdmin.collection('teachers').getOne(userId);
        user.type = 'teacher';
      } else {
        throw new Error('Invalid user type');
      }
    } catch (e) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // เพิ่มข้อมูล user ใน request
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      student_id: user.student_id,
      type: user.type
    };
    req.token = token;
    
    next();
    
  } catch (error) {
    console.error('[auth] Authentication error:', error);
    return res.status(401).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

// Middleware สำหรับตรวจสอบว่าเป็น teacher
export const requireTeacher = (req, res, next) => {
  if (!req.user || req.user.type !== 'teacher') {
    return res.status(403).json({
      success: false,
      message: 'Teacher access required'
    });
  }
  next();
};

// Middleware สำหรับตรวจสอบว่าเป็น student
export const requireStudent = (req, res, next) => {
  if (!req.user || req.user.type !== 'student') {
    return res.status(403).json({
      success: false,
      message: 'Student access required'
    });
  }
  next();
};

export default requireAuth;