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

async function createPointsCollection() {
  try {
    await adminLogin();
    
    console.log('🔄 Creating points collection...');
    
    // สร้าง collection points
    const collectionData = {
      name: 'points',
      type: 'base',
      schema: [
        {
          name: 'student',
          type: 'relation',
          required: true,
          options: {
            collectionId: '', // จะต้องหา collection id ของ users/students
            cascadeDelete: false,
            minSelect: null,
            maxSelect: 1,
            displayFields: ['email', 'firstName', 'lastName']
          }
        },
        {
          name: 'assignment',
          type: 'relation',
          required: false,
          options: {
            collectionId: '', // จะต้องหา collection id ของ assignments
            cascadeDelete: false,
            minSelect: null,
            maxSelect: 1,
            displayFields: ['title']
          }
        },
        {
          name: 'quiz',
          type: 'relation',
          required: false,
          options: {
            collectionId: '', // จะต้องหา collection id ของ quizzes
            cascadeDelete: false,
            minSelect: null,
            maxSelect: 1,
            displayFields: ['title']
          }
        },
        {
          name: 'class',
          type: 'relation',
          required: true,
          options: {
            collectionId: '', // จะต้องหา collection id ของ classes
            cascadeDelete: false,
            minSelect: null,
            maxSelect: 1,
            displayFields: ['name', 'code']
          }
        },
        {
          name: 'points',
          type: 'number',
          required: true,
          options: {
            min: 0,
            max: null
          }
        },
        {
          name: 'max_points',
          type: 'number',
          required: true,
          options: {
            min: 1,
            max: null
          }
        },
        {
          name: 'percentage',
          type: 'number',
          required: false,
          options: {
            min: 0,
            max: 100
          }
        },
        {
          name: 'source_type',
          type: 'select',
          required: true,
          options: {
            maxSelect: 1,
            values: ['assignment', 'quiz', 'participation', 'bonus', 'penalty', 'manual']
          }
        },
        {
          name: 'description',
          type: 'text',
          required: false,
          options: {
            min: null,
            max: 500
          }
        },
        {
          name: 'earned_date',
          type: 'date',
          required: true,
          options: {}
        },
        {
          name: 'is_bonus',
          type: 'bool',
          required: false,
          options: {}
        },
        {
          name: 'is_penalty',
          type: 'bool', 
          required: false,
          options: {}
        }
      ],
      indexes: [
        'CREATE INDEX idx_points_student ON points (student)',
        'CREATE INDEX idx_points_class ON points (class)',
        'CREATE INDEX idx_points_earned_date ON points (earned_date)'
      ],
      listRule: '@request.auth.id != "" && (student = @request.auth.id || @request.auth.role = "teacher" || @request.auth.role = "admin")',
      viewRule: '@request.auth.id != "" && (student = @request.auth.id || @request.auth.role = "teacher" || @request.auth.role = "admin")',
      createRule: '@request.auth.role = "teacher" || @request.auth.role = "admin"',
      updateRule: '@request.auth.role = "teacher" || @request.auth.role = "admin"',
      deleteRule: '@request.auth.role = "admin"'
    };
    
    // ดึง collection IDs ที่ต้องใช้
    console.log('🔍 Finding collection IDs...');
    const collections = await pb.collections.getList(1, 50);
    
    const usersCollection = collections.items.find(c => c.name === 'users');
    const studentsCollection = collections.items.find(c => c.name === 'students'); 
    const assignmentsCollection = collections.items.find(c => c.name === 'assignments');
    const quizzesCollection = collections.items.find(c => c.name === 'quizzes');
    const classesCollection = collections.items.find(c => c.name === 'classes');
    
    if (!usersCollection && !studentsCollection) {
      throw new Error('No users or students collection found');
    }
    if (!assignmentsCollection) {
      throw new Error('No assignments collection found');
    }
    if (!classesCollection) {
      throw new Error('No classes collection found');
    }
    
    // ใช้ users collection ถ้ามี ไม่งั้นใช้ students
    const studentCollectionId = usersCollection ? usersCollection.id : studentsCollection.id;
    
    // อัพเดต collection IDs
    collectionData.schema[0].options.collectionId = studentCollectionId; // student
    collectionData.schema[1].options.collectionId = assignmentsCollection.id; // assignment
    if (quizzesCollection) {
      collectionData.schema[2].options.collectionId = quizzesCollection.id; // quiz
    }
    collectionData.schema[3].options.collectionId = classesCollection.id; // class
    
    console.log(`📋 Using collections:`);
    console.log(`   - Students: ${usersCollection ? 'users' : 'students'} (${studentCollectionId})`);
    console.log(`   - Assignments: ${assignmentsCollection.id}`);
    console.log(`   - Quizzes: ${quizzesCollection ? quizzesCollection.id : 'not found'}`);
    console.log(`   - Classes: ${classesCollection.id}`);
    
    // สร้าง collection
    try {
      const pointsCollection = await pb.collections.create(collectionData);
      console.log('✅ Points collection created successfully!');
      console.log(`   - Collection ID: ${pointsCollection.id}`);
      console.log(`   - Collection Name: ${pointsCollection.name}`);
      console.log(`   - Fields: ${pointsCollection.schema.length} fields`);
      
      return pointsCollection;
    } catch (createError) {
      if (createError.message.includes('already exists') || createError.message.includes('duplicate')) {
        console.log('⚠️ Points collection already exists');
        const existingCollection = await pb.collection('points').getList(1, 1);
        console.log('✅ Using existing points collection');
        return { id: 'existing', name: 'points' };
      } else {
        throw createError;
      }
    }
    
  } catch (error) {
    console.error('❌ Error creating points collection:', error.message);
    if (error.data) {
      console.error('   Details:', JSON.stringify(error.data, null, 2));
    }
  }
}

// สร้าง sample points records จาก submissions ที่มีอยู่
async function createPointsFromSubmissions() {
  try {
    console.log('\n🔄 Creating points records from submissions...');
    
    // ดึง submissions ที่มี grade
    const submissions = await pb.collection('submissions').getList(1, 500, {
      filter: 'grade > 0',
      expand: 'student,assignment,assignment.class'
    });
    
    console.log(`Found ${submissions.items.length} graded submissions`);
    
    let created = 0;
    let skipped = 0;
    let errors = 0;
    
    for (const submission of submissions.items) {
      try {
        const student = submission.expand?.student;
        const assignment = submission.expand?.assignment;
        const classInfo = assignment?.expand?.class;
        
        if (!student || !assignment || !classInfo) {
          console.log(`⚠️ Missing expand data for submission ${submission.id}`);
          skipped++;
          continue;
        }
        
        // ตรวจสอบว่ามี points record แล้วมั้ย
        try {
          const existing = await pb.collection('points').getFirstListItem(
            `student = "${student.id}" && assignment = "${assignment.id}"`
          );
          console.log(`⚠️ Points already exist for ${student.email} - ${assignment.title}`);
          skipped++;
          continue;
        } catch (e) {
          // ไม่เจอ = ยังไม่มี
        }
        
        // สร้าง points record
        const pointsData = {
          student: student.id,
          assignment: assignment.id,
          class: classInfo.id,
          points: submission.grade,
          max_points: assignment.max_score || 500,
          percentage: Math.round((submission.grade / (assignment.max_score || 500)) * 100),
          source_type: 'assignment',
          description: `คะแนนจากงาน: ${assignment.title}`,
          earned_date: submission.submitted_at || submission.created,
          is_bonus: false,
          is_penalty: false
        };
        
        const newPoints = await pb.collection('points').create(pointsData);
        console.log(`✅ Created points: ${student.email} → ${assignment.title} (${submission.grade}/${assignment.max_score || 500})`);
        created++;
        
      } catch (error) {
        console.error(`❌ Error processing submission ${submission.id}:`, error.message);
        errors++;
      }
    }
    
    console.log('\n🎉 Points creation completed!');
    console.log(`📊 Summary:`);
    console.log(`   - Points created: ${created}`);
    console.log(`   - Points skipped: ${skipped}`);
    console.log(`   - Errors: ${errors}`);
    
    // แสดงสถิติคะแนนของนักเรียน
    await showStudentPointsSummary();
    
  } catch (error) {
    console.error('❌ Error creating points from submissions:', error.message);
  }
}

async function showStudentPointsSummary() {
  try {
    console.log('\n📈 Student points summary:');
    
    const points = await pb.collection('points').getList(1, 500, {
      expand: 'student,class',
      sort: '-points'
    });
    
    // รวมคะแนนตามนักเรียน
    const studentTotals = {};
    
    for (const point of points.items) {
      const student = point.expand?.student;
      if (!student) continue;
      
      if (!studentTotals[student.email]) {
        studentTotals[student.email] = {
          name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
          totalPoints: 0,
          assignments: 0,
          classes: new Set()
        };
      }
      
      studentTotals[student.email].totalPoints += point.points;
      studentTotals[student.email].assignments++;
      
      if (point.expand?.class) {
        studentTotals[student.email].classes.add(point.expand.class.name);
      }
    }
    
    // แสดงนักเรียน 10 อันดับแรก
    const sortedStudents = Object.entries(studentTotals)
      .sort(([,a], [,b]) => b.totalPoints - a.totalPoints)
      .slice(0, 10);
    
    console.log('\n🏆 Top 10 students by total points:');
    sortedStudents.forEach(([email, data], index) => {
      console.log(`   ${index + 1}. ${email} (${data.name})`);
      console.log(`      Total: ${data.totalPoints} points from ${data.assignments} assignments`);
      console.log(`      Classes: ${Array.from(data.classes).join(', ')}`);
    });
    
  } catch (error) {
    console.error('❌ Error showing summary:', error.message);
  }
}

async function main() {
  console.log('🚀 Setting up Points Collection...');
  await createPointsCollection();
  await createPointsFromSubmissions();
}

main();