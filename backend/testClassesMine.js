// Test script to verify /api/classes/mine endpoint
import PocketBase from 'pocketbase';
import fetch from 'node-fetch';

const PB_URL = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3002';

async function test() {
	try {
		console.log('🔐 Logging in as student...');
		const pb = new PocketBase(PB_URL);
		
		// Login as student
		const authData = await pb.collection('users').authWithPassword('66050920@kmitl.ac.th', 'password123');
		console.log('✅ Logged in as:', authData.record.email);
		console.log('   User ID:', authData.record.id);
		console.log('   Role:', authData.record.role);
		console.log('   Token:', authData.token.substring(0, 20) + '...');
		
		// Call backend /api/classes/mine
		console.log('\n📚 Fetching classes from backend...');
		const res = await fetch(`${BACKEND_URL}/api/classes/mine`, {
			headers: {
				'Authorization': `Bearer ${authData.token}`
			}
		});
		
		if (!res.ok) {
			const text = await res.text();
			console.error('❌ Backend returned error:', res.status, text);
			return;
		}
		
		const data = await res.json();
		console.log('✅ Backend response:', JSON.stringify(data, null, 2));
		
		if (data.success && data.items) {
			console.log(`\n🎉 Found ${data.items.length} classes!`);
			data.items.forEach((c, i) => {
				console.log(`   ${i+1}. ${c.name} ${c.section || ''} (ID: ${c.id})`);
			});
		} else {
			console.warn('⚠️ No classes returned');
		}
		
	} catch (err) {
		console.error('❌ Error:', err.message);
		console.error(err);
	}
}

test();
