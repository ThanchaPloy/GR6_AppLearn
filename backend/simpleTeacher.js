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

async function simpleCreateTeacher() {
  try {
    // เข้าระบบ admin ก่อน
    await adminLogin();
    
    const email = '66050461@kmitl.ac.th';
    
    console.log('🔄 Creating teacher for:', email);
    
    // หา user record ก่อน
    const user = await pb.collection('users').getFirstListItem(`email = "${email}"`);
    console.log('Found user:', user.id);
    
    // ลองสร้าง teacher record ด้วยข้อมูลขั้นต่ำ
    try {
      const teacherRecord = {
        user: user.id,
        profile_public: true // ลอง true แทน false
      };
      
      const newTeacher = await pb.collection('teachers').create(teacherRecord);
      console.log(`✅ Successfully created teacher:`, {
        id: newTeacher.id,
        user: newTeacher.user,
        employee_id: newTeacher.employee_id,
        profile_public: newTeacher.profile_public
      });
    } catch (createError) {
      console.error(`❌ Error:`, createError.message);
      console.error('Details:', createError.response?.data || 'No response data');
      
      // ลองด้วย employee_id ด้วย
      try {
        const teacherRecord2 = {
          user: user.id,
          employee_id: '66050461',
          profile_public: true
        };
        
        const newTeacher2 = await pb.collection('teachers').create(teacherRecord2);
        console.log(`✅ Created with employee_id:`, newTeacher2.id);
      } catch (err2) {
        console.error('❌ Even with employee_id failed:', err2.message);
      }
    }
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

// รัน function
simpleCreateTeacher();