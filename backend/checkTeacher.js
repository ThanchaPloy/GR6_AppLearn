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

async function checkAndUpdateTeacher() {
  try {
    // เข้าระบบ admin ก่อน
    await adminLogin();
    
    const email = '66050461@kmitl.ac.th';
    
    console.log('🔍 Checking existing records for:', email);
    
    // ตรวจสอบ users collection
    try {
      const user = await pb.collection('users').getFirstListItem(`email = "${email}"`);
      console.log(`📧 Found in users collection:`, {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      });
      
      // อัปเดตให้เป็น teacher role ถ้ายังไม่ใช่
      if (user.role !== 'teacher') {
        await pb.collection('users').update(user.id, { role: 'teacher' });
        console.log('✅ Updated user role to teacher');
      }
    } catch (e) {
      console.log(`⚠️  Not found in users collection`);
    }
    
    // ตรวจสอบ teachers collection
    try {
      // หาด้วย user relation
      const teacher = await pb.collection('teachers').getFirstListItem(`user.email = "${email}"`);
      console.log(`👨‍🏫 Found in teachers collection:`, {
        id: teacher.id,
        user: teacher.user,
        employee_id: teacher.employee_id
      });
    } catch (e) {
      console.log(`⚠️  Not found in teachers collection - will create`);
      
      // สร้างใน teachers collection โดยใช้ user.id เป็น relation
      try {
        // ดึง user record ก่อน
        const user = await pb.collection('users').getFirstListItem(`email = "${email}"`);
        
        const teacherRecord = {
          user: user.id, // relation กับ users collection
          employee_id: '66050461',
          profile_public: false
        };
        
        const newTeacher = await pb.collection('teachers').create(teacherRecord);
        console.log(`✅ Created teacher: ${email} - ID: ${newTeacher.id}, Employee ID: ${newTeacher.employee_id}`);
      } catch (createError) {
        console.error(`❌ Error creating teacher:`, createError.message);
        if (createError.response) {
          console.error('Response data:', createError.response.data);
        }
      }
    }
    
    console.log('🎉 Check and update completed!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// รัน function
checkAndUpdateTeacher();