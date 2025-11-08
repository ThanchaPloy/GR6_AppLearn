import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

// โหลด environment variables จาก .env
dotenv.config();

// เชื่อมต่อ PocketBase
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

// helper: manual admin auth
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
  const record = data?.record || data?.admin || data?.data || null;
  if (!token) throw new Error('no token returned from admin auth');
  try {
    pb.authStore.save(token, record);
    console.log('✅ Admin authenticated');
  } catch (e) { 
    try { pb.authStore.save(token); } catch (e2) { /* ignore */ }
  }
  return true;
}

async function addTeacher() {
  try {
    // เข้าระบบ admin ก่อน
    await adminLogin();
    
    const email = '66050461@kmitl.ac.th';
    const password = 'test1234';
    const name = 'อาจารย์ผู้สอน';
    
    console.log('🔄 Adding teacher:', email);
    
    // 1. เพิ่มใน users collection (เป็น teacher role)
    try {
      // ตรวจสอบว่ามี user นี้อยู่แล้วมั้ย
      try {
        const existing = await pb.collection('users').getFirstListItem(`email = "${email}"`);
        console.log(`⚠️  User ${email} already exists in users collection, skipping user creation...`);
      } catch (e) {
        // ไม่เจอ user = สร้างใหม่
        const userRecord = {
          email: email,
          password: password,
          passwordConfirm: password,
          name: name,
          role: 'teacher',
          verified: true,
          created: new Date().toISOString(),
          updated: new Date().toISOString()
        };
        
        const newUser = await pb.collection('users').create(userRecord);
        console.log(`✅ Created user: ${email} - ID: ${newUser.id}`);
      }
    } catch (error) {
      console.error(`❌ Error creating user ${email}:`, error.message);
    }
    
    // 2. เพิ่มใน teachers collection
    try {
      // ตรวจสอบว่ามี teacher นี้อยู่แล้วมั้ย
      try {
        const existing = await pb.collection('teachers').getFirstListItem(`email = "${email}"`);
        console.log(`⚠️  Teacher ${email} already exists in teachers collection, skipping teacher creation...`);
      } catch (e) {
        // ไม่เจอ teacher = สร้างใหม่
        const teacherRecord = {
          email: email,
          password: password,
          name: name,
          created: new Date().toISOString()
        };
        
        const newTeacher = await pb.collection('teachers').create(teacherRecord);
        console.log(`✅ Created teacher: ${email} - ID: ${newTeacher.id}`);
      }
    } catch (error) {
      console.error(`❌ Error creating teacher ${email}:`, error.message);
    }
    
    console.log('🎉 Teacher addition completed!');
    console.log(`📧 Email: ${email}`);
    console.log(`🔐 Password: ${password}`);
    console.log(`👨‍🏫 Role: teacher`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// รัน function
addTeacher();