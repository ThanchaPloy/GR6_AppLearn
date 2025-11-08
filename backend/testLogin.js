import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

async function testLogin() {
  console.log('🔍 Testing login functionality...');
  
  // ทดสอบอีเมล/รหัสผ่านตัวอย่าง
  const testCases = [
    { email: '66050001@example.com', password: 'test1234', type: 'student' },
    { email: '66050461@kmitl.ac.th', password: 'test1234', type: 'teacher' },
    { email: '66050904@kmitl.ac.th', password: 'test1234', type: 'teacher' }
  ];
  
  for (const testCase of testCases) {
    console.log(`\n📧 Testing ${testCase.type}: ${testCase.email}`);
    
    // 1. ทดสอบ PocketBase direct auth
    try {
      const pbTest = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');
      const authResult = await pbTest.collection('users').authWithPassword(testCase.email, testCase.password);
      console.log(`✅ PocketBase auth SUCCESS:`, {
        id: authResult.record.id,
        email: authResult.record.email,
        name: authResult.record.name,
        role: authResult.record.role,
        tokenExists: !!authResult.token
      });
    } catch (pbError) {
      console.log(`❌ PocketBase auth FAILED:`, pbError.message);
      
      // ตรวจสอบว่า user มีอยู่จริงมั้ย
      try {
        // ใช้ admin client เพื่อตรวจสอบ
        await adminLogin();
        const userCheck = await pb.collection('users').getFirstListItem(`email = "${testCase.email}"`);
        console.log(`   📋 User exists in DB:`, {
          id: userCheck.id,
          email: userCheck.email,
          role: userCheck.role,
          verified: userCheck.verified
        });
      } catch (checkError) {
        console.log(`   ⚠️ User not found in DB:`, checkError.message);
      }
    }
    
    // 2. ทดสอบ Backend API auth
    try {
      const response = await fetch('http://localhost:3002/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: testCase.email, 
          password: testCase.password 
        })
      });
      
      const result = await response.json();
      
      if (response.ok) {
        console.log(`✅ Backend API auth SUCCESS:`, {
          success: result.success,
          userEmail: result.user?.email,
          userRole: result.user?.role,
          hasToken: !!result.token
        });
      } else {
        console.log(`❌ Backend API auth FAILED:`, {
          status: response.status,
          message: result.message || 'Unknown error'
        });
      }
    } catch (apiError) {
      console.log(`❌ Backend API connection FAILED:`, apiError.message);
    }
  }
}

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
  } catch (e) { /* ignore */ }
  return true;
}

async function checkBackendStatus() {
  console.log('\n🔍 Checking backend server status...');
  
  try {
    const response = await fetch('http://localhost:3002/api/auth/me', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    
    console.log(`📡 Backend server status: ${response.status}`);
    
    if (response.status === 401) {
      console.log('✅ Backend is running (401 = unauthorized, which is expected)');
    } else if (response.ok) {
      console.log('✅ Backend is running and accessible');
    }
  } catch (error) {
    console.log('❌ Backend server not accessible:', error.message);
  }
}

async function checkPocketBaseStatus() {
  console.log('\n🔍 Checking PocketBase status...');
  
  try {
    const response = await fetch('http://127.0.0.1:8090/api/health');
    if (response.ok) {
      console.log('✅ PocketBase is running and accessible');
    } else {
      console.log(`⚠️ PocketBase response status: ${response.status}`);
    }
  } catch (error) {
    console.log('❌ PocketBase not accessible:', error.message);
  }
}

// รัน tests
async function runAllTests() {
  await checkPocketBaseStatus();
  await checkBackendStatus();
  await testLogin();
}

runAllTests();