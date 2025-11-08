// backend/seedSimple.js
// สร้างข้อมูล mock แบบง่ายๆ ผ่าน REST API

async function seedData() {
  try {
    console.log('🔐 Authenticating as admin...');
    
    // Auth as admin
    const authRes = await fetch('http://127.0.0.1:8090/api/admins/auth-with-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identity: '66050762@kmitl.ac.th',
        password: 'Ploy1234'
      })
    });

    if (!authRes.ok) {
      throw new Error(`Auth failed: ${await authRes.text()}`);
    }

    const authData = await authRes.json();
    const token = authData.token;
    console.log('✅ Authenticated');

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': token
    };

    // Get all classes
    console.log('\n📚 Fetching classes...');
    const classesRes = await fetch('http://127.0.0.1:8090/api/collections/classes/records', { headers });
    const classes = await classesRes.json();
    
    console.log(`Found ${classes.items?.length || 0} classes`);

    if (!classes.items || classes.items.length === 0) {
      console.log('❌ No classes found.');
      return;
    }

    for (const cls of classes.items) {
      console.log(`\n🏫 Processing class: ${cls.name} (${cls.id})`);

      // Get students
      const enrollRes = await fetch(
        `http://127.0.0.1:8090/api/collections/enrollments/records?filter=(class='${cls.id}')&expand=student`,
        { headers }
      );
      const enrolls = await enrollRes.json();
      const students = (enrolls.items || [])
        .filter(e => e.expand?.student)
        .map(e => ({ id: e.expand.student.id, name: `${e.expand.student.firstName} ${e.expand.student.lastName}` }));

      console.log(`   Found ${students.length} students`);

      if (students.length === 0) {
        console.log('   ⚠️  No students, skipping...');
        continue;
      }

      // Create 2 assignments
      console.log('   📝 Creating assignments...');
      const a1 = await fetch('http://127.0.0.1:8090/api/collections/assignments/records', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          class: cls.id,
          title: 'Homework 1',
          description: 'Basic exercises',
          points: 10,
          due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'published'
        })
      });
      const assign1 = await a1.json();
      console.log(`      ✅ ${assign1.title}`);

      const a2 = await fetch('http://127.0.0.1:8090/api/collections/assignments/records', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          class: cls.id,
          title: 'Assignment 2',
          description: 'Advanced topics',
          points: 15,
          due_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'published'
        })
      });
      const assign2 = await a2.json();
      console.log(`      ✅ ${assign2.title}`);

      // Create submissions
      console.log('   📤 Creating submissions...');
      for (const student of students) {
        const grade1 = Math.floor(Math.random() * 5) + 6;
        await fetch('http://127.0.0.1:8090/api/collections/submissions/records', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            assignment: assign1.id,
            student: student.id,
            class: cls.id,
            content: 'Completed',
            grade: grade1,
            status: 'graded',
            submitted_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
          })
        });

        const grade2 = Math.floor(Math.random() * 6) + 10;
        await fetch('http://127.0.0.1:8090/api/collections/submissions/records', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            assignment: assign2.id,
            student: student.id,
            class: cls.id,
            content: 'Completed',
            grade: grade2,
            status: 'graded',
            submitted_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
          })
        });
        console.log(`      ${student.name}: ${grade1}/${assign1.points}, ${grade2}/${assign2.points}`);
      }

      // Create 2 quizzes
      console.log('   ❓ Creating quizzes...');
      const q1 = await fetch('http://127.0.0.1:8090/api/collections/quizzes/records', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          class: cls.id,
          title: 'Quiz 1',
          description: 'Basic concepts',
          total_points: 10,
          time_limit: 30,
          status: 'published',
          due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        })
      });
      const quiz1 = await q1.json();
      console.log(`      ✅ ${quiz1.title}`);

      const q2 = await fetch('http://127.0.0.1:8090/api/collections/quizzes/records', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          class: cls.id,
          title: 'Quiz 2',
          description: 'Advanced topics',
          total_points: 20,
          time_limit: 45,
          status: 'published',
          due_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
        })
      });
      const quiz2 = await q2.json();
      console.log(`      ✅ ${quiz2.title}`);

      // Create quiz attempts
      console.log('   🎯 Creating quiz attempts...');
      for (const student of students) {
        const score1 = Math.floor(Math.random() * 6) + 5;
        await fetch('http://127.0.0.1:8090/api/collections/quiz_attempts/records', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            quiz: quiz1.id,
            student: student.id,
            class: cls.id,
            score: score1,
            total_points: quiz1.total_points,
            completed: true,
            started_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
            completed_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 20 * 60 * 1000).toISOString()
          })
        });

        const score2 = Math.floor(Math.random() * 9) + 12;
        await fetch('http://127.0.0.1:8090/api/collections/quiz_attempts/records', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            quiz: quiz2.id,
            student: student.id,
            class: cls.id,
            score: score2,
            total_points: quiz2.total_points,
            completed: true,
            started_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
            completed_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 35 * 60 * 1000).toISOString()
          })
        });
        console.log(`      ${student.name}: ${score1}/${quiz1.total_points}, ${score2}/${quiz2.total_points}`);
      }

      console.log(`   ✅ Completed: ${cls.name}`);
    }

    console.log('\n🎉 All data seeded successfully!');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

seedData();
