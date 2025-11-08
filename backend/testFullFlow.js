// Full test: login and fetch classes
import PocketBase from 'pocketbase';
import fetch from 'node-fetch';

const PB_URL = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
const BACKEND_URL = 'http://localhost:3002';
const studentEmail = '66050920@kmitl.ac.th';
const studentPass = 'password123';

async function test() {
	try {
		const pb = new PocketBase(PB_URL);
		
		// 1. Login
		console.log('🔐 Logging in as student...');
		const authData = await pb.collection('users').authWithPassword(studentEmail, studentPass);
		console.log('✅ Logged in:', authData.record.email);
		console.log('   User ID:', authData.record.id);
		console.log('   Role:', authData.record.role);
		console.log('   Token:', authData.token.substring(0, 30) + '...\n');
		
		// 2. Call backend /api/classes/mine
		console.log('📚 Calling backend /api/classes/mine...');
		const res = await fetch(`${BACKEND_URL}/api/classes/mine`, {
			headers: {
				'Authorization': `Bearer ${authData.token}`,
				'Content-Type': 'application/json'
			}
		});
		
		console.log('   Response status:', res.status);
		
		if (!res.ok) {
			const text = await res.text();
			console.error('❌ Backend error:', text);
			return;
		}
		
		const data = await res.json();
		console.log('✅ Backend response:', JSON.stringify(data, null, 2));
		
		if (data.success && data.items && data.items.length > 0) {
			console.log(`\n🎉 SUCCESS! Found ${data.items.length} classes:`);
			data.items.forEach((c, i) => {
				console.log(`   ${i+1}. ${c.name} ${c.section || ''}`);
			});
		} else {
			console.log('\n⚠️ No classes returned');
			
			// Debug: check enrollments directly
			console.log('\n🔍 Checking enrollments directly from PocketBase...');
			const enrollments = await pb.collection('enrollments').getFullList({
				filter: `student = "${authData.record.id}"`,
				expand: 'class'
			});
			console.log(`   Found ${enrollments.length} enrollments in PocketBase`);
			if (enrollments.length > 0) {
				enrollments.slice(0, 3).forEach((e, i) => {
					console.log(`   ${i+1}. ${e.expand?.class?.name || 'Unknown'} (ID: ${e.class})`);
				});
			}
		}
		
	} catch (err) {
		console.error('❌ Error:', err.message);
		if (err.stack) console.error(err.stack);
	}
}

test();
