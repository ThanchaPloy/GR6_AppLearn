import PocketBase from 'pocketbase';
import fetch from 'node-fetch';

// Create a PocketBase client used for admin operations.
// The backend will try to authenticate automatically if PB_ADMIN_EMAIL/PB_ADMIN_PASS are set in env.
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

const adminEmail = process.env.PB_ADMIN_EMAIL;
const adminPass = process.env.PB_ADMIN_PASS;

if (adminEmail && adminPass) {
	// authenticate in background using direct HTTP request (compatible with all PocketBase versions)
	console.log('[pbAdminClient] attempting admin auth', { baseUrl: pb.baseUrl, adminEmail });
	
	(async () => {
		try {
			// Use direct HTTP request for admin authentication (compatible with PocketBase 0.22+)
			const res = await fetch(`${pb.baseUrl}/api/admins/auth-with-password`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ identity: adminEmail, password: adminPass })
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const data = await res.json();
			// save token and admin record to authStore
			pb.authStore.save(data.token, data.admin);
			console.log('[pbAdminClient] authenticated as admin successfully');
		} catch (err) {
			console.warn('[pbAdminClient] admin auth failed:', err?.message || err);
			console.warn('[pbAdminClient] Some admin operations may not work. Check PB_ADMIN_EMAIL and PB_ADMIN_PASS.');
		}
	})();
} else {
	console.warn('[pbAdminClient] PB_ADMIN_EMAIL/PB_ADMIN_PASS not set — creating users will fail (Only admins can perform this action).');
}

export default pb;