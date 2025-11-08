// Check and create enrollments for student
import PocketBase from 'pocketbase';
import fetch from 'node-fetch';

const PB_URL = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
const studentEmail = '66050920@kmitl.ac.th';

async function checkEnrollments() {
	try {
		const pb = new PocketBase(PB_URL);
		
		// Admin auth
		console.log('🔐 Authenticating as admin...');
		const res = await fetch(`${PB_URL}/api/admins/auth-with-password`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ 
				identity: process.env.PB_ADMIN_EMAIL || 'devadmin@example.com', 
				password: process.env.PB_ADMIN_PASS || 'NewPass123!' 
			})
		});
		
		if (!res.ok) throw new Error(`Admin auth failed: ${res.status}`);
		
		const authData = await res.json();
		pb.authStore.save(authData.token, authData.admin);
		console.log('✅ Admin authenticated\n');
		
		// Find student
		console.log(`🔍 Finding user: ${studentEmail}`);
		const user = await pb.collection('users').getFirstListItem(`email = "${studentEmail}"`);
		console.log(`✅ User ID: ${user.id}\n`);
		
		// Find enrollments
		console.log(`📚 Finding enrollments for student ID: ${user.id}`);
		const enrollments = await pb.collection('enrollments').getFullList({ 
			filter: `student = "${user.id}"`,
			expand: 'class'
		});
		
		console.log(`✅ Found ${enrollments.length} enrollments:\n`);
		
		if (enrollments.length === 0) {
			console.log('⚠️ No enrollments found! Creating enrollments...\n');
			
			// Get 6 classes
			const classes = await pb.collection('classes').getList(1, 6);
			console.log(`📖 Found ${classes.items.length} classes to enroll in:\n`);
			
			for (const cls of classes.items) {
				console.log(`   Creating enrollment: ${cls.name} ${cls.section || ''} (${cls.id})`);
				await pb.collection('enrollments').create({
					class: cls.id,
					student: user.id,
					joined_at: new Date().toISOString(),
					status: 'active',
					role_in_class: 'student'
				});
			}
			
			console.log(`\n✅ Created ${classes.items.length} enrollments!`);
		} else {
			enrollments.forEach((e, i) => {
				const cls = e.expand?.class;
				console.log(`   ${i+1}. ${cls?.name || 'Unknown'} ${cls?.section || ''} (Class ID: ${e.class})`);
			});
		}
		
	} catch (err) {
		console.error('❌ Error:', err.message);
		if (err.response) console.error('   Response:', JSON.stringify(err.response));
	}
}

checkEnrollments();
