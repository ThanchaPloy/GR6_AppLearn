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

async function checkCoinsData() {
  try {
    await adminLogin();
    
    console.log('🔍 Checking coins data in users...');
    
    // ตรวจสอบ users ที่มี coins
    const usersWithCoins = await pb.collection('users').getList(1, 10, {
      filter: 'coins > 0',
      sort: '-coins'
    });
    
    console.log(`Found ${usersWithCoins.items.length} users with coins:`);
    usersWithCoins.items.forEach((user, index) => {
      console.log(`${index + 1}. ${user.email}: ${user.coins} coins`);
    });
    
    // ตรวจสอบ users ทั้งหมด
    console.log('\n📊 All users coins status:');
    const allUsers = await pb.collection('users').getList(1, 25, {
      sort: '-coins',
      fields: 'id,email,coins'
    });
    
    allUsers.items.forEach((user, index) => {
      const coins = user.coins || 0;
      console.log(`${index + 1}. ${user.email}: ${coins} coins`);
    });
    
    // ตรวจสอบ users collection schema
    console.log('\n🔍 Checking users collection schema...');
    const collections = await pb.collections.getList(1, 50);
    const usersCollection = collections.items.find(c => c.name === 'users');
    
    if (usersCollection) {
      const coinsField = usersCollection.schema.find(field => field.name === 'coins');
      if (coinsField) {
        console.log('✅ Coins field exists in users collection:', coinsField);
      } else {
        console.log('❌ Coins field NOT found in users collection');
        console.log('Available fields:', usersCollection.schema.map(f => f.name));
      }
    }
    
    // ตรวจสอบ specific user
    console.log('\n🧪 Testing specific user...');
    const testUser = allUsers.items[0];
    if (testUser) {
      console.log(`Testing user: ${testUser.email} (ID: ${testUser.id})`);
      
      const userDetail = await pb.collection('users').getOne(testUser.id);
      console.log('User detail:', {
        id: userDetail.id,
        email: userDetail.email,
        coins: userDetail.coins,
        role: userDetail.role
      });
    }
    
  } catch (error) {
    console.error('❌ Error checking coins data:', error.message);
  }
}

checkCoinsData();