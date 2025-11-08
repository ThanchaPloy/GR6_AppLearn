import PocketBase from 'pocketbase';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090');

// admin login helper (uses same pattern as other scripts)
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
  const record = data?.record || data?.admin || data?.data || null;
  if (!token) throw new Error('no token returned from admin auth');
  try { pb.authStore.save(token, record); } catch (e) { try { pb.authStore.save(token); } catch (e2) { /* ignore */ } }
  console.log('✅ Admin authenticated');
}

// Simple CLI arg parsing for --email and --classes
function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (const arg of args) {
    if (arg.startsWith('--email=')) out.email = arg.split('=')[1];
    if (arg.startsWith('--classes=')) out.classes = arg.split('=')[1].split(',').map(s => s.trim()).filter(Boolean);
    if (arg.startsWith('--score=')) out.score = parseInt(arg.split('=')[1], 10);
  }
  return out;
}

// create enrollments for the student into classes (by class_code list or choose up to 2 classes)
async function ensureEnrollments(studentId, classCodes = []) {
  const created = [];
  // fetch classes
  const classesList = await pb.collection('classes').getList(1, 200);
  let selected = [];
  if (classCodes && classCodes.length > 0) {
    selected = classesList.items.filter(c => classCodes.includes(c.code));
  } else {
    // pick up to 2 classes
    selected = classesList.items.slice(0, 2);
  }

  for (const cls of selected) {
    try {
      // check existing
      try {
        await pb.collection('enrollments').getFirstListItem(`student = "${studentId}" && class = "${cls.id}"`);
        console.log(`⚠️ already enrolled in ${cls.name} (${cls.code})`);
        continue;
      } catch (e) { /* not enrolled */ }

      const rec = {
        student: studentId,
        class: cls.id,
        enrollment_date: new Date().toISOString(),
        status: 'active'
      };
      const newE = await pb.collection('enrollments').create(rec);
      created.push({ class: cls, enrollment: newE });
      console.log(`✅ Enrolled into ${cls.name} (${cls.code})`);
    } catch (err) {
      console.error(`❌ Enrollment error for class ${cls?.name || cls?.id}:`, err.message || err);
    }
    await new Promise(r => setTimeout(r, 50));
  }

  return created;
}

async function createSubmissionsForStudent(studentId, classIds, fixedScore = null) {
  const created = [];
  for (const classId of classIds) {
    // find assignments for class
    const assignments = await pb.collection('assignments').getList(1, 200, { filter: `class = "${classId}"` });
    for (const assignment of assignments.items) {
      try {
        // skip if existing
        try {
          await pb.collection('submissions').getFirstListItem(`student = "${studentId}" && assignment = "${assignment.id}"`);
          console.log(`⚠️ submission exists for ${assignment.title}, skipping`);
          continue;
        } catch (e) { /* not found */ }

        let grade = fixedScore;
        if (grade == null) {
          const maxScore = assignment.max_score || 500;
          const minScore = Math.max(50, Math.floor(maxScore * 0.4));
          grade = Math.floor(Math.random() * (maxScore - minScore + 1)) + minScore;
        }

        const status = grade > 0 ? 'turned_in' : 'missing';
        const submitted_at = status === 'missing' ? null : new Date().toISOString();

        const sub = {
          student: studentId,
          assignment: assignment.id,
          status,
          grade,
          submitted_at,
          returned: false
        };

        const newSub = await pb.collection('submissions').create(sub);
        created.push(newSub);
        console.log(`✅ Submission created for assignment ${assignment.title}: ${grade}/${assignment.max_score || 500}`);
      } catch (err) {
        console.error('❌ Error creating submission:', err.message || err);
      }
      await new Promise(r => setTimeout(r, 50));
    }
  }
  return created;
}

async function main() {
  const args = parseArgs();
  const targetEmail = args.email || process.env.TARGET_EMAIL || '66050920@kmitl.ac.th';
  const classCodes = args.classes || (process.env.TARGET_CLASSES ? process.env.TARGET_CLASSES.split(',') : []);
  const fixedScore = args.score || (process.env.TARGET_SCORE ? parseInt(process.env.TARGET_SCORE, 10) : null);

  try {
    await adminLogin();

    // find user by email
    let user;
    try {
      user = await pb.collection('users').getFirstListItem(`email = "${targetEmail}"`);
      console.log(`🔎 Found user ${targetEmail} (id: ${user.id})`);
    } catch (e) {
      console.error(`❌ User ${targetEmail} not found in users collection`);
      return;
    }

    // enroll
    const enrollments = await ensureEnrollments(user.id, classCodes);
    const classIds = enrollments.map(e => e.class.id);

    // if no enrollments created (maybe already enrolled), also include classes from enrollments collection
    if (classIds.length === 0) {
      // find enrollments for this user
      const existing = await pb.collection('enrollments').getList(1, 200, { filter: `student = "${user.id}"` });
      classIds.push(...existing.items.map(it => it.class));
    }

    if (classIds.length === 0) {
      console.log('⚠️ No classes available to create submissions for. Exiting.');
      return;
    }

    // create submissions (scores)
    const subs = await createSubmissionsForStudent(user.id, classIds, fixedScore);

    console.log('\n🎉 Done. Summary:');
    console.log(`   - Enrollments created: ${enrollments.length}`);
    console.log(`   - Submissions created: ${subs.length}`);
    console.log('You can run createPointsCollection.js afterwards to generate points records from submissions if desired.');

  } catch (err) {
    console.error('❌ Main error:', err.message || err);
  }
}

main();
