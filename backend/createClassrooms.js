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

// ข้อมูลห้องเรียน 6 ห้อง
const classrooms = [
  {
    name: 'การเขียนโปรแกรม Python',
    description: 'เรียนรู้พื้นฐานการเขียนโปรแกรมภาษา Python สำหรับผู้เริ่มต้น',
    subject: 'Computer Science',
    teacher_email: '66050461@kmitl.ac.th',
    class_code: 'PY2024001'
  },
  {
    name: 'คณิตศาสตร์ขั้นสูง',
    description: 'แคลคูลัส อินทิเกรชัน และการประยุกต์ในชีวิตจริง',
    subject: 'Mathematics',
    teacher_email: '66050904@kmitl.ac.th',
    class_code: 'MATH2024001'
  },
  {
    name: 'วิทยาศาสตร์ข้อมูล',
    description: 'การวิเคราะห์ข้อมูล Machine Learning และ Data Visualization',
    subject: 'Data Science',
    teacher_email: '66050461@kmitl.ac.th',
    class_code: 'DS2024001'
  },
  {
    name: 'ฟิสิกส์สมัยใหม่',
    description: 'ฟิสิกส์ควอนตัม ทฤษฎีสัมพันธภาพ และฟิสิกส์อนุภาค',
    subject: 'Physics',
    teacher_email: '66050904@kmitl.ac.th',
    class_code: 'PHY2024001'
  },
  {
    name: 'การพัฒนาเว็บแอปพลิเคชัน',
    description: 'HTML CSS JavaScript React และ Node.js',
    subject: 'Web Development',
    teacher_email: '66050461@kmitl.ac.th',
    class_code: 'WEB2024001'
  },
  {
    name: 'เคมีอินทรีย์',
    description: 'โครงสร้างและปฏิกิริยาของสารประกอบอินทรีย์',
    subject: 'Chemistry',
    teacher_email: '66050904@kmitl.ac.th',
    class_code: 'CHEM2024001'
  }
];

async function createClassroomsAndEnrollments() {
  try {
    // เข้าระบบ admin ก่อน
    await adminLogin();
    
    console.log('🏫 Creating 6 classrooms...');
    
    // หา teacher IDs ก่อน
    const teacherEmails = ['66050461@kmitl.ac.th', '66050904@kmitl.ac.th'];
    const teachers = {};
    
    for (const email of teacherEmails) {
      try {
        // หาใน users collection
        const user = await pb.collection('users').getFirstListItem(`email = "${email}"`);
        console.log(`📧 Found teacher user: ${email} (ID: ${user.id})`);
        teachers[email] = user.id;
      } catch (e) {
        console.warn(`⚠️ Teacher ${email} not found in users collection`);
      }
    }
    
    // สร้างห้องเรียน
    const createdClasses = [];
    for (const classroom of classrooms) {
      try {
        const teacherId = teachers[classroom.teacher_email];
        if (!teacherId) {
          console.warn(`⚠️ Skipping ${classroom.name} - teacher not found`);
          continue;
        }
        
        const classRecord = {
          name: classroom.name,
          description: classroom.description,
          subject: classroom.subject,
          teacher: teacherId,
          code: classroom.class_code,
          is_active: true,
          created: new Date().toISOString()
        };
        
        const newClass = await pb.collection('classes').create(classRecord);
        console.log(`✅ Created class: ${classroom.name} (${classroom.class_code}) - ID: ${newClass.id}`);
        
        createdClasses.push({
          id: newClass.id,
          name: classroom.name,
          class_code: classroom.class_code
        });
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (createError) {
        console.error(`❌ Error creating class ${classroom.name}:`, createError.message);
        if (createError.response?.data) {
          console.error('Response data:', createError.response.data);
        }
      }
    }
    
    console.log(`\n👥 Enrolling students (20 students, 2-3 classes each)...`);
    
    // หานักเรียนทั้งหมด
    const students = await pb.collection('users').getList(1, 50, {
      filter: 'role = "student"'
    });
    
    console.log(`Found ${students.items.length} students`);
    
    // สร้าง enrollments
    let enrollmentCount = 0;
    for (const student of students.items) {
      // สุ่มให้นักเรียนเข้าร่วม 2-3 ห้อง
      const numClasses = Math.floor(Math.random() * 2) + 2; // 2-3 ห้อง
      const shuffledClasses = [...createdClasses].sort(() => Math.random() - 0.5);
      const selectedClasses = shuffledClasses.slice(0, numClasses);
      
      for (const classInfo of selectedClasses) {
        try {
          // ตรวจสอบว่าเคย enroll แล้วมั้ย
          try {
            const existing = await pb.collection('enrollments').getFirstListItem(
              `student = "${student.id}" && class = "${classInfo.id}"`
            );
            console.log(`⚠️ ${student.email} already enrolled in ${classInfo.name}, skipping...`);
            continue;
          } catch (e) {
            // ไม่เจอ = ยังไม่ enroll
          }
          
          const enrollmentRecord = {
            student: student.id,
            class: classInfo.id,
            enrollment_date: new Date().toISOString(),
            status: 'active'
          };
          
          await pb.collection('enrollments').create(enrollmentRecord);
          enrollmentCount++;
          console.log(`✅ Enrolled: ${student.email} → ${classInfo.name} (${classInfo.class_code})`);
          
        } catch (enrollError) {
          console.error(`❌ Error enrolling ${student.email}:`, enrollError.message);
        }
      }
      
      // หน่วงเวลาเล็กน้อย
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    
    console.log('\n🎉 Classroom creation and enrollment completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Classes created: ${createdClasses.length}/6`);
    console.log(`   - Total enrollments: ${enrollmentCount}`);
    console.log(`   - Students processed: ${students.items.length}`);
    
    console.log('\n📚 Created classes:');
    createdClasses.forEach(cls => {
      console.log(`   • ${cls.name} (${cls.class_code})`);
    });
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

// รัน function
createClassroomsAndEnrollments();