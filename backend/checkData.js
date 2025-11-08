import PocketBase from 'pocketbase';

const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://pocketbase:8090');

async function checkData() {
  try {
    await pb.admins.authWithPassword('66050762@kmitl.ac.th', 'Ploy1234');
    console.log('✅ Admin auth successful\n');

    // Check users
    const allUsers = await pb.collection('users').getFullList();
    console.log(`📊 Total users: ${allUsers.length}`);
    
    const students = allUsers.filter(u => u.role === 'student');
    console.log(`👨‍🎓 Students (role=student): ${students.length}`);
    if (students.length > 0) {
      console.log('First 3 students:');
      students.slice(0, 3).forEach(s => {
        console.log(`  - ${s.email} | name: ${s.name || 'undefined'}`);
      });
    }

    const teachers = allUsers.filter(u => u.role === 'teacher');
    console.log(`👨‍🏫 Teachers: ${teachers.length}`);

    // Check classes
    const classes = await pb.collection('classes').getFullList();
    console.log(`\n🏫 Total classes: ${classes.length}`);
    if (classes.length > 0) {
      console.log('Classes:');
      classes.forEach(c => {
        console.log(`  - ${c.name} (${c.code || 'no code'}) | teacher: ${c.teacher || 'none'}`);
      });
    }

    // Check assignments
    const assignments = await pb.collection('assignments').getFullList();
    console.log(`\n📝 Total assignments: ${assignments.length}`);

    // Check materials
    const materials = await pb.collection('materials').getFullList();
    console.log(`📚 Total materials: ${materials.length}`);

    // Check submissions
    const submissions = await pb.collection('submissions').getFullList();
    console.log(`✍️ Total submissions: ${submissions.length}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

checkData();
