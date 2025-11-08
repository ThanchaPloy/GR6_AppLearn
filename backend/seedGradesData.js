// backend/seedGradesData.js
// สคริปต์สำหรับสร้างข้อมูล assignments, quizzes, submissions และ quiz_attempts
// เพื่อให้หน้า Grades แสดงข้อมูลได้

import PocketBase from 'pocketbase';

const pb = new PocketBase('http://127.0.0.1:8090');

async function seedGradesData() {
  try {
    console.log('🔐 Authenticating as admin...');
    await pb.admins.authWithPassword('66050762@kmitl.ac.th', 'Pp0896289311');
    console.log('✅ Admin authenticated');

    // ดึงข้อมูล classes ทั้งหมด
    const classes = await pb.collection('classes').getFullList();
    console.log(`📚 Found ${classes.length} classes`);

    if (classes.length === 0) {
      console.log('❌ No classes found. Please create a class first.');
      return;
    }

    for (const classRecord of classes) {
      console.log(`\n🏫 Processing class: ${classRecord.name} (${classRecord.id})`);

      // ดึงนักเรียนในห้อง
      const enrollments = await pb.collection('enrollments').getFullList({
        filter: `class = "${classRecord.id}"`,
        expand: 'student'
      });

      const students = enrollments
        .filter(e => e.expand?.student)
        .map(e => ({
          id: e.expand.student.id,
          name: `${e.expand.student.firstName || ''} ${e.expand.student.lastName || ''}`.trim()
        }));

      console.log(`👥 Found ${students.length} students enrolled`);

      if (students.length === 0) {
        console.log('⚠️  No students enrolled. Skipping this class.');
        continue;
      }

      // สร้าง Assignments (2 ชิ้น)
      console.log('📝 Creating assignments...');
      
      const assignment1 = await pb.collection('assignments').create({
        class: classRecord.id,
        title: 'Homework 1: Introduction to Programming',
        description: 'Complete the basic programming exercises',
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        points: 10,
        status: 'published'
      });
      console.log(`  ✅ Created: ${assignment1.title}`);

      const assignment2 = await pb.collection('assignments').create({
        class: classRecord.id,
        title: 'Assignment 2: Data Structures',
        description: 'Implement basic data structures',
        due_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        points: 15,
        status: 'published'
      });
      console.log(`  ✅ Created: ${assignment2.title}`);

      // สร้าง submissions สำหรับแต่ละนักเรียน
      console.log('📤 Creating submissions...');
      for (const student of students) {
        // Assignment 1 submissions (คะแนนสุ่ม 6-10)
        const grade1 = Math.floor(Math.random() * 5) + 6;
        await pb.collection('submissions').create({
          assignment: assignment1.id,
          student: student.id,
          class: classRecord.id,
          content: 'Completed homework 1',
          grade: grade1,
          status: 'graded',
          submitted_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
        });
        console.log(`    ${student.name}: ${grade1}/${assignment1.points}`);

        // Assignment 2 submissions (คะแนนสุ่ม 10-15)
        const grade2 = Math.floor(Math.random() * 6) + 10;
        await pb.collection('submissions').create({
          assignment: assignment2.id,
          student: student.id,
          class: classRecord.id,
          content: 'Completed assignment 2',
          grade: grade2,
          status: 'graded',
          submitted_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
        });
        console.log(`    ${student.name}: ${grade2}/${assignment2.points}`);
      }

      // สร้าง Quizzes (2 ชุด)
      console.log('❓ Creating quizzes...');

      const quiz1 = await pb.collection('quizzes').create({
        class: classRecord.id,
        title: 'Quiz 1: Programming Basics',
        description: 'Test your knowledge of basic programming concepts',
        total_points: 10,
        time_limit: 30,
        status: 'published',
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });
      console.log(`  ✅ Created: ${quiz1.title}`);

      const quiz2 = await pb.collection('quizzes').create({
        class: classRecord.id,
        title: 'Quiz 2: Advanced Topics',
        description: 'Test your understanding of advanced programming topics',
        total_points: 20,
        time_limit: 45,
        status: 'published',
        due_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      });
      console.log(`  ✅ Created: ${quiz2.title}`);

      // สร้าง quiz_attempts สำหรับแต่ละนักเรียน
      console.log('🎯 Creating quiz attempts...');
      for (const student of students) {
        // Quiz 1 attempts (คะแนนสุ่ม 5-10)
        const score1 = Math.floor(Math.random() * 6) + 5;
        await pb.collection('quiz_attempts').create({
          quiz: quiz1.id,
          student: student.id,
          class: classRecord.id,
          score: score1,
          total_points: quiz1.total_points,
          completed: true,
          started_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 20 * 60 * 1000).toISOString()
        });
        console.log(`    ${student.name}: ${score1}/${quiz1.total_points}`);

        // Quiz 2 attempts (คะแนนสุ่ม 12-20)
        const score2 = Math.floor(Math.random() * 9) + 12;
        await pb.collection('quiz_attempts').create({
          quiz: quiz2.id,
          student: student.id,
          class: classRecord.id,
          score: score2,
          total_points: quiz2.total_points,
          completed: true,
          started_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 35 * 60 * 1000).toISOString()
        });
        console.log(`    ${student.name}: ${score2}/${quiz2.total_points}`);
      }

      console.log(`\n✅ Completed seeding data for class: ${classRecord.name}`);
    }

    console.log('\n🎉 All data seeded successfully!');
    console.log('📊 You can now view the Grades page with real data.');

  } catch (error) {
    console.error('❌ Error seeding data:', error);
    if (error.response) {
      console.error('Response:', error.response);
    }
  }
}

// Run the seed script
seedGradesData();
