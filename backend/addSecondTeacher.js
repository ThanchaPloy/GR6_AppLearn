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
  try {
    pb.authStore.save(token);
    console.log('✅ Admin authenticated');
  } catch (e) { /* ignore */ }
  return true;
}

async function addSecondTeacher() {
  try {
    await adminLogin();
    
    const email = '66050904@kmitl.ac.th';
    const password = 'test1234';
    const name = 'ครูวิทยาศาสตร์';
    
    console.log('🔄 Adding second teacher:', email);
    
    // สร้างใน users collection
    let userId;
    try {
      const existing = await pb.collection('users').getFirstListItem(`email = "${email}"`);
      console.log(`⚠️ User ${email} already exists`);
      userId = existing.id;
    } catch (e) {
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
      userId = newUser.id;
    }
    
    // สร้างใน teachers collection
    try {
      const existing = await pb.collection('teachers').getFirstListItem(`user.email = "${email}"`);
      console.log(`⚠️ Teacher ${email} already exists in teachers collection`);
    } catch (e) {
      const teacherRecord = {
        user: userId,
        employee_id: '66050904',
        profile_public: true
      };
      
      const newTeacher = await pb.collection('teachers').create(teacherRecord);
      console.log(`✅ Created teacher: ${email} - ID: ${newTeacher.id}`);
    }
    
    console.log('🎉 Second teacher setup completed!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

addSecondTeacher();