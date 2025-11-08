// Quick Node.js script to insert sample data directly using PocketBase SDK
const PocketBase = require('pocketbase/cjs');

const pb = new PocketBase('http://127.0.0.1:8090');

const users = [
  "Alice Johnson", "Bob Smith", "Carol Williams", "David Brown", "Emily Davis",
  "Frank Miller", "Grace Wilson", "Henry Moore", "Ivy Taylor", "Jack Anderson", 
  "Kelly Thomas", "Leo Jackson", "Maya White", "Noah Harris", "Olivia Martin",
  "Paul Thompson", "Quinn Garcia", "Ruby Martinez", "Sam Robinson", "Tina Clark"
];

async function insertData() {
  try {
    // Authenticate as admin
    await pb.admins.authWithPassword('66050762@kmitl.ac.th', 'your_admin_password');
    console.log('✅ Admin authenticated successfully');

    console.log('🚀 Starting data insertion...');

    for (let i = 0; i < 20; i++) {
      const userNumber = String(i + 1).padStart(2, '0');
      const email = `66050${userNumber}@example.com`;
      const name = users[i];
      const [firstName, lastName] = name.split(' ');

      try {
        // Insert into students collection
        const studentData = {
          email: email,
          name: name,
          student_id: `66050${userNumber}`,
          password: 'test1234',
          passwordConfirm: 'test1234'
        };

        const student = await pb.collection('students').create(studentData);
        console.log(`✅ Created student: ${email} (${name})`);

        // Also insert into users collection for authentication
        const userData = {
          email: email,
          password: 'test1234',
          passwordConfirm: 'test1234',
          name: name,
          firstName: firstName,
          lastName: lastName,
          role: 'student'
        };

        try {
          const user = await pb.collection('users').create(userData);
          console.log(`✅ Created user: ${email}`);
        } catch (userError) {
          console.log(`⚠️  User ${email} might already exist: ${userError.message}`);
        }

      } catch (error) {
        console.error(`❌ Error creating ${email}:`, error.message);
      }

      // Small delay to prevent overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    console.log('🎉 Data insertion completed!');
    console.log('📋 Created 20 students with emails: 66050001@example.com to 66050020@example.com');
    console.log('🔐 All passwords are: test1234');
    console.log('👤 All users have role: student');

  } catch (error) {
    console.error('❌ Admin authentication failed:', error.message);
    console.log('💡 Please check your admin credentials in the script');
  }
}

insertData();