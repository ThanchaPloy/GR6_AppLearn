import PocketBase from 'pocketbase';

const pb = new PocketBase('http://127.0.0.1:8090');

(async () => {
  try {
  const res = await pb.admins.authWithPassword('devadmin@example.com', 'NewPass123!');
    console.log('AUTH OK', res);
  } catch (err) {
    console.error('AUTH ERROR', err);
  }
})();
