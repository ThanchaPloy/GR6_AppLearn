// backend/src/routes/store.js
import express from 'express';
import pbAuth from '../middlewares/pbAuth.js';
import pbAdmin from '../pbAdminClient.js';

const router = express.Router();

// ข้อมูล mock สินค้าในร้าน (สามารถย้ายไปเก็บในฐานข้อมูลได้)
const STORE_ITEMS = {
  Hat: [
    { id: "hat1", name: "Red Cap", price: 500, color: "#ff6666", category: "Hat", description: "Cool red cap for your avatar" },
    { id: "hat2", name: "Blue Cap", price: 500, color: "#6666ff", category: "Hat", description: "Stylish blue cap" },
    { id: "hat3", name: "Green Cap", price: 750, color: "#66ff66", category: "Hat", description: "Fresh green cap" },
    { id: "hat4", name: "Yellow Cap", price: 600, color: "#ffff66", category: "Hat", description: "Bright yellow cap" },
    { id: "hat5", name: "Purple Cap", price: 800, color: "#cc66ff", category: "Hat", description: "Royal purple cap" },
  ],
  Eye: [
    { id: "eye1", name: "Cool Sunglasses", price: 300, color: "#333", category: "Eye", description: "Look cool with sunglasses" },
    { id: "eye2", name: "Heart Eyes", price: 400, color: "#ff69b4", category: "Eye", description: "Show your love" },
  ],
  Mouth: [
    { id: "mouth1", name: "Big Smile", price: 200, color: "#fff", category: "Mouth", description: "Always be happy" },
    { id: "mouth2", name: "Surprised", price: 250, color: "#fff", category: "Mouth", description: "Express surprise" },
  ],
  Skin: [
    { id: "skin1", name: "Tan Skin", price: 1000, color: "#d2b48c", category: "Skin", description: "Warm tan skin tone" },
    { id: "skin2", name: "Dark Skin", price: 1000, color: "#8b4513", category: "Skin", description: "Rich dark skin tone" },
  ],
  "B.G": [
    { id: "bg1", name: "Beach Background", price: 1500, color: "#87ceeb", category: "B.G", description: "Tropical beach scene" },
    { id: "bg2", name: "City Background", price: 1200, color: "#708090", category: "B.G", description: "Urban city skyline" },
  ]
};

// ดึงรายการหมวดหมู่สินค้า
router.get('/categories', (req, res) => {
  try {
    const categories = Object.keys(STORE_ITEMS);
    res.json({
      success: true,
      categories
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get categories',
      message: error.message
    });
  }
});

// ดึงรายการสินค้าทั้งหมด หรือตามหมวดหมู่
router.get('/items', (req, res) => {
  try {
    const { category } = req.query;
    
    if (category) {
      // ดึงสินค้าตามหมวดหมู่
      const items = STORE_ITEMS[category] || [];
      res.json({
        success: true,
        category,
        items
      });
    } else {
      // ดึงสินค้าทั้งหมด
      res.json({
        success: true,
        items: STORE_ITEMS
      });
    }
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get items',
      message: error.message
    });
  }
});

// ดึงข้อมูลสินค้าเฉพาะ
router.get('/items/:itemId', (req, res) => {
  try {
    const { itemId } = req.params;
    
    // ค้นหาสินค้าจากทุกหมวดหมู่
    let foundItem = null;
    for (const category in STORE_ITEMS) {
      const item = STORE_ITEMS[category].find(item => item.id === itemId);
      if (item) {
        foundItem = item;
        break;
      }
    }
    
    if (!foundItem) {
      return res.status(404).json({
        error: 'Item not found'
      });
    }
    
    res.json({
      success: true,
      item: foundItem
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get item',
      message: error.message
    });
  }
});

// ซื้อสินค้า
router.post('/purchase', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { item_id, confirm = false } = req.body;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    if (!item_id) {
      return res.status(400).json({ error: 'Item ID is required' });
    }

    // ค้นหาสินค้า
    let item = null;
    for (const category in STORE_ITEMS) {
      const foundItem = STORE_ITEMS[category].find(i => i.id === item_id);
      if (foundItem) {
        item = foundItem;
        break;
      }
    }

    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    // ดึงข้อมูลนักเรียน
    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const metadata = studentRecord.extra_info || {};
    const currentCoins = metadata.coins || 5000;
    const purchases = metadata.purchases || [];

    // ตรวจสอบว่าซื้อแล้วหรือยัง
    const alreadyOwned = purchases.some(p => p.item_id === item_id);
    if (alreadyOwned) {
      return res.status(400).json({ 
        error: 'Item already owned',
        item: item
      });
    }

    // ตรวจสอบเหรียญ
    if (currentCoins < item.price) {
      return res.status(400).json({
        error: 'Insufficient coins',
        required: item.price,
        current: currentCoins,
        shortage: item.price - currentCoins
      });
    }

    if (!confirm) {
      // ส่งข้อมูลเพื่อยืนยัน
      return res.json({
        success: true,
        confirm_required: true,
        item: item,
        current_coins: currentCoins,
        remaining_after_purchase: currentCoins - item.price
      });
    }

    // ดำเนินการซื้อ
    const newCoins = currentCoins - item.price;
    const updatedMetadata = {
      ...metadata,
      coins: newCoins,
      lastCoinUpdate: new Date().toISOString(),
      coinHistory: [
        ...(metadata.coinHistory || []).slice(-9),
        {
          type: 'spend',
          amount: item.price,
          reason: 'Store purchase',
          item_id: item.id,
          item_name: item.name,
          date: new Date().toISOString()
        }
      ],
      purchases: [
        ...purchases,
        {
          item_id: item.id,
          item_name: item.name,
          category: item.category,
          price: item.price,
          purchased_at: new Date().toISOString()
        }
      ]
    };

    await pbAdmin.collection('students').update(studentRecord.id, {
      extra_info: updatedMetadata
    });

    res.json({
      success: true,
      message: 'Purchase successful!',
      item: item,
      coins_spent: item.price,
      remaining_coins: newCoins
    });

  } catch (error) {
    console.error('Purchase error:', error);
    res.status(500).json({
      error: 'Purchase failed',
      message: error.message
    });
  }
});

// ดึงรายการสินค้าที่ซื้อแล้วของนักเรียน (เพิ่มใน students.js แล้ว แต่เพิ่มที่นี่ด้วยเพื่อความสะดวก)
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
    const currentCoins = metadata.coins || 5000;

    res.json({
      success: true,
      current_coins: currentCoins,
      purchases: purchases.sort((a, b) => new Date(b.purchased_at) - new Date(a.purchased_at)),
      total_purchased: purchases.length
    });

  } catch (error) {
    console.error('Get purchases error:', error);
    res.status(500).json({
      error: 'Failed to get purchases',
      message: error.message
    });
  }
});

// ตรวจสอบว่าสินค้าใดบ้างที่ซื้อแล้ว
router.post('/check-ownership', pbAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { item_ids } = req.body;

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Access denied. Students only.' });
    }

    if (!Array.isArray(item_ids)) {
      return res.status(400).json({ error: 'item_ids must be an array' });
    }

    const studentRecord = await pbAdmin.collection('students')
      .getFirstListItem(`user = "${userId}"`)
      .catch(() => null);

    if (!studentRecord) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const metadata = studentRecord.extra_info || {};
    const purchases = metadata.purchases || [];
    const ownedItemIds = purchases.map(p => p.item_id);

    const ownership = {};
    item_ids.forEach(id => {
      ownership[id] = ownedItemIds.includes(id);
    });

    res.json({
      success: true,
      ownership
    });

  } catch (error) {
    console.error('Check ownership error:', error);
    res.status(500).json({
      error: 'Failed to check ownership',
      message: error.message
    });
  }
});

export default router;