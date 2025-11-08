// Simple script to insert sample data using node-fetch
import fetch from 'node-fetch';

// ข้อมูลตัวอย่าง 20 คน
const users = [
  "Alice Johnson", "Bob Smith", "Carol Williams", "David Brown", "Emily Davis",
  "Frank Miller", "Grace Wilson", "Henry Moore", "Ivy Taylor", "Jack Anderson", 
  "Kelly Thomas", "Leo Jackson", "Maya White", "Noah Harris", "Olivia Martin",
  "Paul Thompson", "Quinn Garcia", "Ruby Martinez", "Sam Robinson", "Tina Clark"
];

async function insertUsers() {
  console.log('🚀 Starting user insertion via API...');
  
  for (let i = 0; i < 20; i++) {
    const userNumber = String(i + 1).padStart(2, '0');
    const email = `660500${userNumber}@example.com`;
    const [firstName, lastName] = users[i].split(' ');
    
    const userData = {
      email: email,
      password: 'test1234',
      firstName: firstName,
      lastName: lastName,
      role: 'student'
    };

    try {
      const response = await fetch('http://localhost:3002/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData)
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log(`✅ Created: ${email} (${users[i]})`);
      } else {
        console.log(`⚠️  ${email}: ${result.message}`);
      }
      
      // หน่วงเวลาเล็กน้อย
      await new Promise(resolve => setTimeout(resolve, 100));
      
    } catch (error) {
      console.error(`❌ Error creating ${email}:`, error.message);
    }
  }
  
  console.log('🎉 User insertion completed!');
}

async function insertStudents() {
  console.log('🚀 Starting student insertion via API...');
  
  for (let i = 0; i < 20; i++) {
    const userNumber = String(i + 1).padStart(2, '0');
    const email = `660500${userNumber}@example.com`;
    const studentId = `660500${userNumber}`;
    const name = users[i];
    
    const studentData = {
      email: email,
      password: 'test1234',
      firstName: name.split(' ')[0],
      lastName: name.split(' ')[1] || '',
      role: 'student'
    };

    try {
      const response = await fetch('http://localhost:3002/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(studentData)
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log(`✅ Created student: ${email} (${name})`);
      } else {
        console.log(`⚠️  ${email}: ${result.message || result.error || 'Unknown error'}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
    } catch (error) {
      console.error(`❌ Error creating student ${email}:`, error.message);
    }
  }
  
  console.log('🎉 Student insertion completed!');
}

// เลือกรันแบบไหน
const option = process.argv[2] || 'students';

if (option === 'users') {
  insertUsers();
} else if (option === 'students') {
  insertStudents();
} else {
  console.log('Usage: node simple-insert.js [users|students]');
}

export { insertUsers, insertStudents };