import fetch from 'node-fetch';

async function testPointsAPI() {
  console.log('🔄 Testing Points API...');
  
  // ลองทั้ง port 3002 และ 3003
  let baseUrl = 'http://localhost:3002/api';
  
  console.log('\n🔍 Checking server availability...');
  try {
    const testResponse = await fetch(`${baseUrl}/health`);
    console.log('✅ Server responding on port 3002');
  } catch (e) {
    console.log('⚠️ Port 3002 not responding, trying 3003...');
    baseUrl = 'http://localhost:3003/api';
    try {
      const testResponse = await fetch(`${baseUrl}/health`);
      console.log('✅ Server responding on port 3003');
    } catch (e2) {
      console.log('❌ Neither port is responding');
      return;
    }
  }
  
  try {
    // Test health endpoint
    console.log('\n1. Testing health endpoint...');
    const healthResponse = await fetch(`${baseUrl}/health`);
    const healthData = await healthResponse.json();
    console.log('Health:', healthData);
    
    // Test admin status
    console.log('\n2. Testing admin status...');
    const adminResponse = await fetch(`${baseUrl}/admin/status`);
    const adminData = await adminResponse.json();
    console.log('Admin status:', adminData);
    
    // Test class points (ใช้ class ID ที่มีอยู่)
    const classId = 'v8fore2yk43dld7'; // Python class
    console.log(`\n3. Testing class points for class ${classId}...`);
    const classPointsResponse = await fetch(`${baseUrl}/points/class-points/${classId}`);
    
    if (classPointsResponse.ok) {
      const classPointsData = await classPointsResponse.json();
      console.log('Class points data:', JSON.stringify(classPointsData, null, 2));
    } else {
      const errorText = await classPointsResponse.text();
      console.log('Class points error:', classPointsResponse.status, errorText);
    }
    
    // Test student points
    console.log('\n4. Testing student points...');
    // ดึง student ID จาก user ที่มีอยู่
    
    const usersResponse = await fetch('http://localhost:8090/api/collections/users/records?page=1&perPage=1');
    if (usersResponse.ok) {
      const usersData = await usersResponse.json();
      if (usersData.items && usersData.items.length > 0) {
        const studentId = usersData.items[0].id;
        console.log(`Testing student points for student ${studentId}...`);
        
        const studentPointsResponse = await fetch(`${baseUrl}/points/student-points/${studentId}`);
        if (studentPointsResponse.ok) {
          const studentPointsData = await studentPointsResponse.json();
          console.log('Student points summary:', {
            studentId: studentPointsData.studentId,
            totalPoints: studentPointsData.stats.totalPoints,
            totalMaxPoints: studentPointsData.stats.totalMaxPoints,
            averagePercentage: studentPointsData.stats.averagePercentage,
            assignmentCount: studentPointsData.stats.assignmentCount
          });
        } else {
          const errorText = await studentPointsResponse.text();
          console.log('Student points error:', studentPointsResponse.status, errorText);
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Test error:', error.message);
  }
}

testPointsAPI();