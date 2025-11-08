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

async function syncPointsFromSubmissions() {
  try {
    await adminLogin();
    
    console.log('🔄 Syncing points from submissions to points collection...');
    
    // ตรวจสอบว่ามี points collection มั้ย ถ้าไม่มีจะแสดงข้อผิดพลาด
    let hasPointsCollection = true;
    try {
      await pb.collection('points').getList(1, 1);
    } catch (e) {
      hasPointsCollection = false;
      console.log('⚠️ Points collection not found, will try to create points based on submissions');
    }
    
    // ดึงข้อมูล submissions ทั้งหมดที่มีคะแนน
    const submissions = await pb.collection('submissions').getList(1, 500, {
      filter: 'grade > 0',
      expand: 'student,assignment,assignment.class'
    });
    
    console.log(`Found ${submissions.items.length} submissions with grades`);
    
    let pointsCreated = 0;
    let pointsSkipped = 0;
    let pointsErrors = 0;
    
    for (const submission of submissions.items) {
      try {
        const student = submission.expand?.student;
        const assignment = submission.expand?.assignment;
        const classInfo = assignment?.expand?.class;
        
        if (!student || !assignment || !classInfo) {
          console.log(`⚠️ Missing expand data for submission ${submission.id}, skipping...`);
          pointsSkipped++;
          continue;
        }
        
        // ถ้ามี points collection ให้ตรวจสอบว่ามี record แล้วมั้ย
        if (hasPointsCollection) {
          try {
            const existing = await pb.collection('points').getFirstListItem(
              `student = "${student.id}" && assignment = "${assignment.id}"`
            );
            console.log(`⚠️ Points already exist for ${student.email} in ${assignment.title}, skipping...`);
            pointsSkipped++;
            continue;
          } catch (e) {
            // ไม่เจอ = ยังไม่มี points record
          }
        }
        
        // สร้าง points record
        const pointsRecord = {
          student: student.id,
          assignment: assignment.id,
          class: classInfo.id,
          points: submission.grade,
          max_points: assignment.max_score || 500,
          percentage: Math.round((submission.grade / (assignment.max_score || 500)) * 100),
          earned_date: submission.submitted_at || new Date().toISOString(),
          source: 'assignment_submission',
          description: `Points from: ${assignment.title}`,
          created: new Date().toISOString()
        };
        
        try {
          let newPoints;
          if (hasPointsCollection) {
            newPoints = await pb.collection('points').create(pointsRecord);
          } else {
            // ถ้าไม่มี points collection ให้แสดงข้อมูลที่จะสร้าง
            newPoints = { id: 'simulated', ...pointsRecord };
            console.log(`📝 Would create points record:`, {
              student: student.email,
              assignment: assignment.title,
              points: pointsRecord.points,
              max_points: pointsRecord.max_points,
              percentage: pointsRecord.percentage
            });
          }
          
          if (hasPointsCollection) {
            console.log(`✅ Created points: ${student.email} → ${assignment.title} (${submission.grade}/${assignment.max_score || 500})`);
          }
          pointsCreated++;
          
        } catch (createError) {
          console.error(`❌ Error creating points for ${student.email}:`, createError.message);
          pointsErrors++;
        }
        
      } catch (error) {
        console.error(`❌ Error processing submission ${submission.id}:`, error.message);
        pointsErrors++;
      }
    }
    
    console.log('\n🎉 Points sync completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Submissions processed: ${submissions.items.length}`);
    console.log(`   - Points created: ${pointsCreated}`);
    console.log(`   - Points skipped: ${pointsSkipped}`);
    console.log(`   - Errors: ${pointsErrors}`);
    
    if (!hasPointsCollection) {
      console.log('\n💡 Note: Points collection not found.');
      console.log('   You may need to create the points collection in PocketBase admin UI first.');
      console.log('   Suggested fields for points collection:');
      console.log('   - student (relation to users)');
      console.log('   - assignment (relation to assignments)');
      console.log('   - class (relation to classes)');
      console.log('   - points (number)');
      console.log('   - max_points (number)');
      console.log('   - percentage (number)');
      console.log('   - earned_date (date)');
      console.log('   - source (text)');
      console.log('   - description (text)');
    }
    
    // สรุปคะแนนรวมต่อนักเรียน
    console.log('\n📈 Top 5 students by total points:');
    const studentPoints = {};
    
    for (const submission of submissions.items) {
      const student = submission.expand?.student;
      if (student && submission.grade > 0) {
        if (!studentPoints[student.email]) {
          studentPoints[student.email] = { total: 0, assignments: 0 };
        }
        studentPoints[student.email].total += submission.grade;
        studentPoints[student.email].assignments++;
      }
    }
    
    const sortedStudents = Object.entries(studentPoints)
      .sort(([,a], [,b]) => b.total - a.total)
      .slice(0, 5);
    
    sortedStudents.forEach(([email, data], index) => {
      console.log(`   ${index + 1}. ${email}: ${data.total} points (${data.assignments} assignments)`);
    });
    
  } catch (error) {
    console.error('❌ Main error:', error.message);
  }
}

syncPointsFromSubmissions();