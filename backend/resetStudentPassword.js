// Reset password for student user
import PocketBase from 'pocketbase';
import fetch from 'node-fetch';

const PB_URL = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
const studentEmail = '66050920@kmitl.ac.th';
const newPassword = 'password123';

async function resetPassword() {
	try {
		const pb = new PocketBase(PB_URL);
		
		// Admin auth using direct HTTP (compatible with all PB versions)
		console.log('🔐 Authenticating as admin...');
		const res = await fetch(`${PB_URL}/api/admins/auth-with-password`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ 
				identity: process.env.PB_ADMIN_EMAIL || 'devadmin@example.com', 
				password: process.env.PB_ADMIN_PASS || 'NewPass123!' 
			})
		});
		
		if (!res.ok) {
			const text = await res.text();
			throw new Error(`Admin auth failed: ${res.status} ${text}`);
		}
		
		const authData = await res.json();
		pb.authStore.save(authData.token, authData.admin);
		console.log('✅ Admin authenticated');
		
		// Find student user
		console.log(`\n🔍 Finding user: ${studentEmail}`);
		const user = await pb.collection('users').getFirstListItem(`email = "${studentEmail}"`);
		console.log('✅ Found user:', user.id, user.email, 'role:', user.role);
		
		// Reset password
		console.log(`\n🔑 Resetting password to: ${newPassword}`);
		await pb.collection('users').update(user.id, { 
			password: newPassword, 
			passwordConfirm: newPassword 
		});
		console.log('✅ Password reset successfully!');
		
		// Test login
		console.log(`\n🧪 Testing login...`);
		const testPb = new PocketBase(PB_URL);
		const testAuth = await testPb.collection('users').authWithPassword(studentEmail, newPassword);
		console.log('✅ Login test successful!');
		console.log('   User ID:', testAuth.record.id);
		console.log('   Role:', testAuth.record.role);
		
	} catch (err) {
		console.error('❌ Error:', err.message);
		if (err.response) console.error('   Response:', err.response);
	}
}

resetPassword();
