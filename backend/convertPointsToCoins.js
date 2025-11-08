import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

async function adminLogin() {
  const adminEmail = process.env.PB_ADMIN_EMAIL;
  const adminPass = process.env.PB_ADMIN_PASS;
  if (!adminEmail || !adminPass) {
    throw new Error('PB_ADMIN_EMAIL/PB_ADMIN_PASS not set');
  }
  const authUrl = `${pb.baseUrl.replace(/\/$/, '')}/api/admins/auth-with-password`;
  const res = await fetch(authUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: adminEmail, password: adminPass }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (data && (data.message || JSON.stringify(data))) || `status ${res.status}`;
    throw new Error(msg);
  }
  const token = data?.token || data?.auth?.token || data?.data?.token;
  if (!token) throw new Error('no token returned from admin auth');
  pb.authStore.save(token);
  console.log('✅ Admin authenticated');
  return true;
}

async function convertPointsToCoins() {
  try {
    await adminLogin();
    
    console.log('🪙 Converting points to coins for all users...');
    
    // ดึงคะแนนทั้งหมดจาก points collection
    const points = await pb.collection('points').getList(1, 500, {
      expand: 'student'
    });
    
    console.log(`Found ${points.items.length} point records`);
    
    // รวมคะแนนตามนักเรียน
    const userCoins = {};
    
    for (const point of points.items) {
      const student = point.expand?.student;
      if (!student) {
        console.log(`⚠️ No student data for point ${point.id}`);
        continue;
      }
      
      if (!userCoins[student.id]) {
        userCoins[student.id] = {
          email: student.email,
          totalPoints: 0,
          totalCoins: 0
        };
      }
      
      userCoins[student.id].totalPoints += point.points;
    }
    
    console.log(`\n🔄 Updating coins for ${Object.keys(userCoins).length} users...`);
    
    let updated = 0;
    let errors = 0;
    
    // อัพเดต coins ในฐานข้อมูล (สมมติว่า 1 point = 1 coin)
    for (const [userId, userData] of Object.entries(userCoins)) {
      try {
        userData.totalCoins = userData.totalPoints; // 1 point = 1 coin
        
        // อัพเดต users table
        await pb.collection('users').update(userId, {
          coins: userData.totalCoins
        });
        
        console.log(`✅ ${userData.email}: ${userData.totalPoints} points → ${userData.totalCoins} coins`);
        updated++;
        
      } catch (error) {
        console.error(`❌ Error updating ${userData.email}:`, error.message);
        errors++;
      }
    }
    
    console.log('\n🎉 Conversion completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Users updated: ${updated}`);
    console.log(`   - Errors: ${errors}`);
    
    // แสดงผู้มีเหรียญมากที่สุด 10 อันดับ
    const topUsers = Object.values(userCoins)
      .sort((a, b) => b.totalCoins - a.totalCoins)
      .slice(0, 10);
    
    console.log('\n🏆 Top 10 users by coins:');
    topUsers.forEach((user, index) => {
      console.log(`   ${index + 1}. ${user.email}: ${user.totalCoins.toLocaleString()} 🪙`);
    });
    
    // สร้าง coin transaction history (optional)
    console.log('\n💰 Creating coin transaction history...');
    let transactionCreated = 0;
    
    for (const point of points.items) {
      try {
        const student = point.expand?.student;
        if (!student) continue;
        
        // ตรวจสอบว่ามี coin_transactions collection มั้ย
        let hasCoinTransactions = false;
        try {
          await pb.collection('coin_transactions').getList(1, 1);
          hasCoinTransactions = true;
        } catch (e) {
          // ไม่มี collection
        }
        
        if (hasCoinTransactions) {
          // สร้าง transaction record
          await pb.collection('coin_transactions').create({
            user: student.id,
            amount: point.points,
            type: 'earned',
            source: 'points_conversion',
            source_id: point.id,
            description: `คะแนนจาก: ${point.description || 'งาน/แบบทดสอบ'}`,
            created: point.earned_date || point.created
          });
          
          transactionCreated++;
        }
      } catch (error) {
        // ไม่ต้องแสดง error สำหรับ transaction เพราะอาจจะไม่มี collection
      }
    }
    
    if (transactionCreated > 0) {
      console.log(`✅ Created ${transactionCreated} coin transaction records`);
    } else {
      console.log(`💡 No coin_transactions collection found - skipping transaction history`);
    }
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

async function addCoinsFieldToUsers() {
  try {
    await adminLogin();
    
    console.log('🔧 Adding coins field to users collection...');
    
    // ดึง users collection schema
    const collections = await pb.collections.getList(1, 50);
    const usersCollection = collections.items.find(c => c.name === 'users');
    
    if (!usersCollection) {
      throw new Error('Users collection not found');
    }
    
    // ตรวจสอบว่ามี coins field แล้วมั้ย
    const hasCoinsField = usersCollection.schema.some(field => field.name === 'coins');
    
    if (hasCoinsField) {
      console.log('✅ Coins field already exists in users collection');
      return;
    }
    
    // เพิ่ม coins field
    const newSchema = [...usersCollection.schema, {
      name: 'coins',
      type: 'number',
      required: false,
      options: {
        min: 0,
        max: null
      }
    }];
    
    await pb.collections.update(usersCollection.id, {
      schema: newSchema
    });
    
    console.log('✅ Added coins field to users collection');
    
  } catch (error) {
    console.error('❌ Error adding coins field:', error.message);
  }
}

async function main() {
  console.log('🪙 Points to Coins Conversion System');
  
  // เพิ่ม coins field ก่อน
  await addCoinsFieldToUsers();
  
  // แปลงคะแนนเป็นเหรียญ
  await convertPointsToCoins();
}

main();
