// backend/src/routes/students.js
import express from 'express';
import pbAuth from '../middlewares/pbAuth.js';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ดึงข้อมูลเหรียญของนักเรียน
router.get('/coins', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // ตรวจสอบว่าเป็นนักเรียนหรือไม่
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    // ดึงข้อมูลนักเรียนจาก students table
    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    // ดึง coins จาก metadata หรือเซ็ตค่าเริ่มต้น
    const metadata = studentRecord.extra_info || {};
    const coins = metadata.coins || 5000; // ค่าเริ่มต้น 5000 coins

    res.json({ 
      success: true, 
      coins,
      student_id: studentRecord.student_id 
    });

  } catch (error) {
    console.error('Get coins error:', error);
    res.status(500).json({ 
      error: 'Failed to get coins', 
      message: error.message 
    });
  }
});

// เพิ่มเหรียญให้นักเรียน (เมื่อทำงานได้คะแนน)
router.post('/coins/add', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount, reason = 'Assignment completion' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    // ตรวจสอบว่าเป็นนักเรียนหรือไม่
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    // ดึงข้อมูลนักเรียน
    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    // อัพเดตเหรียญ
    const currentMetadata = studentRecord.extra_info || {};
    const currentCoins = currentMetadata.coins || 5000;
    const newCoins = currentCoins + Math.floor(amount);

    const updatedMetadata = {
      ...currentMetadata,
      coins: newCoins,
      lastCoinUpdate: new Date().toISOString(),
      coinHistory: [
        ...(currentMetadata.coinHistory || []).slice(-9), // เก็บ 10 รายการล่าสุด
        {
          type: 'add',
          amount: Math.floor(amount),
          reason,
          date: new Date().toISOString()
        }
      ]
    };

    await pbAdmin.collection('students').update(studentRecord.id, {
      extra_info: updatedMetadata
    });

    res.json({
      success: true,
      coins: newCoins,
      added: Math.floor(amount),
      reason
    });

  } catch (error) {
    console.error('Add coins error:', error);
    res.status(500).json({
      error: 'Failed to add coins',
      message: error.message
    });
  }
});

// ใช้เหรียญ (ซื้อของใน store)
router.post('/coins/spend', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount, item_id, item_name, reason = 'Store purchase' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    // ตรวจสอบว่าเป็นนักเรียนหรือไม่
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    // ดึงข้อมูลนักเรียน
    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    // ตรวจสอบเหรียญที่มี
    const currentMetadata = studentRecord.extra_info || {};
    const currentCoins = currentMetadata.coins || 5000;

    if (currentCoins < amount) {
      return res.status(400).json({ 
        error: 'Insufficient coins',
        current: currentCoins,
        required: amount
      });
    }

    // หักเหรียญ
    const newCoins = currentCoins - Math.floor(amount);
    const updatedMetadata = {
      ...currentMetadata,
      coins: newCoins,
      lastCoinUpdate: new Date().toISOString(),
      coinHistory: [
        ...(currentMetadata.coinHistory || []).slice(-9),
        {
          type: 'spend',
          amount: Math.floor(amount),
          reason,
          item_id,
          item_name,
          date: new Date().toISOString()
        }
      ],
      // เพิ่มรายการสินค้าที่ซื้อ
      purchases: [
        ...(currentMetadata.purchases || []),
        {
          item_id,
          item_name,
          price: Math.floor(amount),
          purchased_at: new Date().toISOString()
        }
      ]
    };

    await pbAdmin.collection('students').update(studentRecord.id, {
      extra_info: updatedMetadata
    });

    res.json({
      success: true,
      coins: newCoins,
      spent: Math.floor(amount),
      item_name,
      reason
    });

  } catch (error) {
    console.error('Spend coins error:', error);
    res.status(500).json({
      error: 'Failed to spend coins',
      message: error.message
    });
  }
});

// ดึงประวัติการใช้เหรียญ
router.get('/coins/history', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const metadata = studentRecord.extra_info || {};
    const coinHistory = metadata.coinHistory || [];
    const currentCoins = metadata.coins || 5000;

    res.json({
      success: true,
      current_coins: currentCoins,
      history: coinHistory.sort((a, b) => new Date(b.date) - new Date(a.date))
    });

  } catch (error) {
    console.error('Get coin history error:', error);
    res.status(500).json({
      error: 'Failed to get coin history',
      message: error.message
    });
  }
});

// ดึงรายการสินค้าที่ซื้อแล้ว
router.get('/purchases', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const metadata = studentRecord.extra_info || {};
    const purchases = metadata.purchases || [];

    res.json({
      success: true,
      purchases: purchases.sort((a, b) => new Date(b.purchased_at) - new Date(a.purchased_at))
    });

  } catch (error) {
    console.error('Get purchases error:', error);
    res.status(500).json({
      error: 'Failed to get purchases',
      message: error.message
    });
  }
});

export default router;