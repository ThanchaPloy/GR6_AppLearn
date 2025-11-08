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

// ฟังก์ชันสุ่มคะแนน 100-500
function getRandomScore(maxScore = 500) {
  // ให้คะแนนอยู่ในช่วง 100 ถึงคะแนนเต็ม (ไม่เกิน 500)
  const minScore = 100;
  const actualMaxScore = Math.min(maxScore, 500);
  return Math.floor(Math.random() * (actualMaxScore - minScore + 1)) + minScore;
}

// ฟังก์ชันสุ่มสถานะการส่งงาน
function getRandomSubmissionStatus() {
  const statuses = ['turned_in', 'turned_in', 'turned_in', 'late', 'missing']; // เน้นส่งทันเวลา
  return statuses[Math.floor(Math.random() * statuses.length)];
}

// ฟังก์ชันสร้างวันที่ส่งงาน
function getRandomSubmissionDate(dueDate) {
  const due = new Date(dueDate);
  const daysBefore = Math.floor(Math.random() * 7); // ส่งก่อนกำหนด 0-7 วัน
  const submissionDate = new Date(due.getTime() - (daysBefore * 24 * 60 * 60 * 1000));
  return submissionDate.toISOString();
}

async function insertRandomScores() {
  try {
    await adminLogin();
    
    console.log('🎯 Inserting random scores for all students...');
    
    // ดึงข้อมูล assignments ทั้งหมด
    const assignments = await pb.collection('assignments').getList(1, 100);
    console.log(`Found ${assignments.items.length} assignments`);
    
    // ดึงข้อมูลนักเรียนทั้งหมด
    const students = await pb.collection('users').getList(1, 100, {
      filter: 'role = "student"'
    });
    console.log(`Found ${students.items.length} students`);
    
    let submissionCount = 0;
    let totalPossibleSubmissions = 0;
    
    for (const assignment of assignments.items) {
      console.log(`\n📝 Processing assignment: ${assignment.title}`);
      
      // หานักเรียนที่ลงทะเบียนในคลาสนี้
      const enrollments = await pb.collection('enrollments').getList(1, 100, {
        filter: `class = "${assignment.class}"`,
        expand: 'student'
      });
      
      console.log(`   👥 ${enrollments.items.length} students enrolled in this class`);
      
      for (const enrollment of enrollments.items) {
        try {
          const student = enrollment.expand?.student;
          if (!student) continue;
          
          totalPossibleSubmissions++;
          
          // ตรวจสอบว่ามี submission แล้วมั้ย
          try {
            const existing = await pb.collection('submissions').getFirstListItem(
              `student = "${student.id}" && assignment = "${assignment.id}"`
            );
            console.log(`   ⚠️ ${student.email} already submitted ${assignment.title}, skipping...`);
            continue;
          } catch (e) {
            // ไม่เจอ submission = ยังไม่ส่ง
          }
          
          const status = getRandomSubmissionStatus();
          const score = getRandomScore(assignment.max_score || 500);
          
          let submissionRecord = {
            student: student.id,
            assignment: assignment.id,
            status: status,
            grade: score, // ใช้ 'grade' แทน 'score'
            submitted_at: getRandomSubmissionDate(assignment.due_date),
            returned: false
          };
          
          // ถ้าไม่ส่งงาน (missing) ไม่ต้องใส่คะแนน
          if (status === 'missing') {
            submissionRecord.grade = 0;
            submissionRecord.submitted_at = null;
          }
          
          const newSubmission = await pb.collection('submissions').create(submissionRecord);
          
          const statusEmoji = status === 'turned_in' ? '✅' : status === 'late' ? '⏰' : '❌';
          console.log(`   ${statusEmoji} ${student.email}: ${score}/${assignment.max_score || 500} (${status})`);
          
          submissionCount++;
          
        } catch (createError) {
          console.error(`   ❌ Error creating submission for ${enrollment.expand?.student?.email}:`, createError.message);
        }
      }
      
      // หน่วงเวลาเล็กน้อย
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n🎉 Score insertion completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Total assignments: ${assignments.items.length}`);
    console.log(`   - Total students: ${students.items.length}`);
    console.log(`   - Possible submissions: ${totalPossibleSubmissions}`);
    console.log(`   - Submissions created: ${submissionCount}`);
    console.log(`   - Success rate: ${Math.round((submissionCount / totalPossibleSubmissions) * 100)}%`);
    
    // สรุปคะแนนเฉลี่ยตาม assignment
    console.log('\n📈 Score summary by assignment:');
    for (const assignment of assignments.items.slice(0, 5)) { // แสดงแค่ 5 งานแรก
      try {
        const submissions = await pb.collection('submissions').getList(1, 100, {
          filter: `assignment = "${assignment.id}" && status != "missing"`,
        });
        
        if (submissions.items.length > 0) {
          const avgScore = submissions.items.reduce((sum, sub) => sum + (sub.grade || 0), 0) / submissions.items.length;
          console.log(`   • ${assignment.title}: ${Math.round(avgScore)}/${assignment.max_score || 500} (${submissions.items.length} submissions)`);
        }
      } catch (e) {
        // ignore error
      }
    }
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

insertRandomScores();