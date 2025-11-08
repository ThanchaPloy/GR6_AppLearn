import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

// โหลด environment variables จาก .env (ถ้ามี)
dotenv.config();

// เชื่อมต่อ PocketBase (ใช้ค่า POCKETBASE_URL ถ้ามี)
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

// helper: manual admin auth (use same method as pbAdminClient to get token)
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
    console.log('[adminLogin] got token:', String(token).slice(0, 8) + '...');
    pb.authStore.save(token, record);
    console.log('[adminLogin] authStore token set:', !!pb.authStore.token);
  } catch (e) { try { pb.authStore.save(token); console.log('[adminLogin] authStore token set (fallback)'); } catch (e2) { /* ignore */ } }
  return true;
}

// ข้อมูลตัวอย่าง 20 คน
const sampleUsers = [
  { firstName: "Alice", lastName: "Johnson" },
  { firstName: "Bob", lastName: "Smith" },
  { firstName: "Carol", lastName: "Williams" },
  { firstName: "David", lastName: "Brown" },
  { firstName: "Emily", lastName: "Davis" },
  { firstName: "Frank", lastName: "Miller" },
  { firstName: "Grace", lastName: "Wilson" },
  { firstName: "Henry", lastName: "Moore" },
  { firstName: "Ivy", lastName: "Taylor" },
  { firstName: "Jack", lastName: "Anderson" },
  { firstName: "Kelly", lastName: "Thomas" },
  { firstName: "Leo", lastName: "Jackson" },
  { firstName: "Maya", lastName: "White" },
  { firstName: "Noah", lastName: "Harris" },
  { firstName: "Olivia", lastName: "Martin" },
  { firstName: "Paul", lastName: "Thompson" },
  { firstName: "Quinn", lastName: "Garcia" },
  { firstName: "Ruby", lastName: "Martinez" },
  { firstName: "Sam", lastName: "Robinson" },
  { firstName: "Tina", lastName: "Clark" }
];

async function insertSampleUsers() {
  try {
    // เข้าระบบ admin ก่อนถึงจะ insert ได้
    try {
      await adminLogin();
      console.log('✅ Admin authenticated (manual)');
    } catch (err) {
      console.error('⚠️ Admin authentication failed:', err?.message || err);
      return; // หยุดทำงานถ้าเข้าระบบ admin ไม่ได้
    }

    console.log('🔄 Starting user insertion...');
    
    for (let i = 0; i < 20; i++) {
      const userNumber = String(i + 1).padStart(2, '0'); // 01, 02, ..., 20
      const email = `660500${userNumber}@example.com`;
      const userData = sampleUsers[i];
      
      const userRecord = {
        email: email,
        password: 'test1234',
        passwordConfirm: 'test1234',
        name: `${userData.firstName} ${userData.lastName}`,
        first_name: userData.firstName,
        last_name: userData.lastName,
        role: 'student', // หรือ role ที่ต้องการ
        verified: true,
        created: new Date().toISOString(),
        updated: new Date().toISOString()
      };

      try {
        // ตรวจสอบว่ามี email ซ้ำมั้ย
        try {
          const existing = await pb.collection('users').getFirstListItem(`email = "${email}"`);
          console.log(`⚠️  User ${email} already exists, skipping...`);
          continue;
        } catch (e) {
          // ไม่เจอ user = ดี สามารถสร้างได้
        }

        const newUser = await pb.collection('users').create(userRecord);
        console.log(`✅ Created user: ${email} (${userData.firstName} ${userData.lastName}) - ID: ${newUser.id}`);
        
        // หน่วงเวลาเล็กน้อยเพื่อไม่ให้ spam API
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (createError) {
        console.error(`❌ Error creating user ${email}:`, createError.message);
        if (createError.response) {
          console.error('   Response data:', createError.response.data);
        }
      }
    }

    console.log('🎉 User insertion completed!');
    
    // แสดงสรุปผลลัพธ์
    const totalUsers = await pb.collection('users').getList(1, 1);
    console.log(`📊 Total users in database: ${totalUsers.totalItems}`);
    
  } catch (authError) {
    console.error('❌ Admin authentication failed:', authError.message);
  }
}

// สำหรับ students collection (ถ้าต้องการ)
async function insertSampleStudents() {
  try {
    // เข้าระบบ admin ก่อนถึงจะ insert ได้
    try {
      await adminLogin();
      console.log('✅ Admin authenticated (manual)');
    } catch (err) {
      console.error('⚠️ Admin authentication failed:', err?.message || err);
      return; // หยุดทำงานถ้าเข้าระบบ admin ไม่ได้
    }

    console.log('🔄 Starting student insertion...');
    
    for (let i = 0; i < 20; i++) {
      const studentNumber = String(i + 1).padStart(2, '0');
      const email = `660500${studentNumber}@example.com`;
      const studentId = `660500${studentNumber}`;
      const userData = sampleUsers[i];
      
      const studentRecord = {
        email: email,
        password: 'test1234',
        name: `${userData.firstName} ${userData.lastName}`,
        student_id: studentId,
        created: new Date().toISOString()
      };

      try {
        // ตรวจสอบว่ามี email หรือ student_id ซ้ำมั้ย
        try {
          const existing = await pb.collection('students').getFirstListItem(
            `email = "${email}" || student_id = "${studentId}"`
          );
          console.log(`⚠️  Student ${email} already exists, skipping...`);
          continue;
        } catch (e) {
          // ไม่เจอ = ดี
        }

        const newStudent = await pb.collection('students').create(studentRecord);
        console.log(`✅ Created student: ${email} (${userData.firstName} ${userData.lastName}) - ID: ${newStudent.id}`);
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (createError) {
        console.error(`❌ Error creating student ${email}:`, createError.message);
      }
    }

    console.log('🎉 Student insertion completed!');
    
  } catch (authError) {
    console.error('❌ Admin authentication failed:', authError.message);
  }
}

// สำหรับ teachers collection (ตัวอย่าง 5 คน)
async function insertSampleTeachers() {
  const teacherData = [
    { firstName: "Dr. Michael", lastName: "Thompson" },
    { firstName: "Prof. Sarah", lastName: "Johnson" },
    { firstName: "Dr. Robert", lastName: "Lee" },
    { firstName: "Prof. Linda", lastName: "Garcia" },
    { firstName: "Dr. James", lastName: "Wilson" }
  ];

  try {
    try {
      await adminLogin();
      console.log('✅ Admin authenticated (manual)');
    } catch (err) {
      console.warn('⚠️ Admin authentication failed:', err?.message || err);
    }

    console.log('🔄 Starting teacher insertion...');
    
    for (let i = 0; i < teacherData.length; i++) {
      const teacherNumber = String(i + 1).padStart(2, '0');
      const email = `teacher${teacherNumber}@example.com`;
      const teacher = teacherData[i];
      
      const teacherRecord = {
        email: email,
        password: 'test1234',
        name: `${teacher.firstName} ${teacher.lastName}`,
        created: new Date().toISOString()
      };

      try {
        const newTeacher = await pb.collection('teachers').create(teacherRecord);
        console.log(`✅ Created teacher: ${email} (${teacher.firstName} ${teacher.lastName}) - ID: ${newTeacher.id}`);
        
      } catch (createError) {
        console.error(`❌ Error creating teacher ${email}:`, createError.message);
      }
    }

    console.log('🎉 Teacher insertion completed!');
    
  } catch (authError) {
    console.error('❌ Admin authentication failed:', authError.message);
  }
}

// เลือกฟังก์ชันที่ต้องการรัน
console.log('🚀 PocketBase Sample Data Insertion Tool');
console.log('Choose which collection to populate:');
console.log('1. Users collection');
console.log('2. Students collection');  
console.log('3. Teachers collection');
console.log('4. All collections');

// รันตามที่ต้องการ
const runOption = process.argv[2] || '1';

switch (runOption) {
  case '1':
    insertSampleUsers();
    break;
  case '2':
    insertSampleStudents();
    break;
  case '3':
    insertSampleTeachers();
    break;
  case '4':
    insertSampleUsers().then(() => insertSampleStudents()).then(() => insertSampleTeachers());
    break;
  default:
    console.log('Usage: node insertSampleData.js [1|2|3|4]');
    console.log('  1 = Users only');
    console.log('  2 = Students only');
    console.log('  3 = Teachers only');
    console.log('  4 = All collections');
}

export { insertSampleUsers, insertSampleStudents, insertSampleTeachers };