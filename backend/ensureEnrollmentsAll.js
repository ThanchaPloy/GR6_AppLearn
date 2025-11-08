import PocketBase from 'pocketbase'
import dotenv from 'dotenv'
import fetch from 'node-fetch'

dotenv.config()
const pb = new PocketBase(process.env.POCKETBASE_URL || 'http://127.0.0.1:8090')

async function adminLogin() {
  const adminEmail = process.env.PB_ADMIN_EMAIL
  const adminPass = process.env.PB_ADMIN_PASS
  if (!adminEmail || !adminPass) throw new Error('PB_ADMIN_EMAIL/PB_ADMIN_PASS not set')
  const authUrl = `${pb.baseUrl.replace(/\/$/, '')}/api/admins/auth-with-password`
  const res = await fetch(authUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: adminEmail, password: adminPass })
  })
  const data = await res.json().catch(()=>null)
  if (!res.ok) throw new Error(data?.message || `status ${res.status}`)
  const token = data?.token || data?.auth?.token || data?.data?.token
  if (!token) throw new Error('no token returned from admin auth')
  try { pb.authStore.save(token) } catch (e) { try { pb.authStore.save(token, data?.record) } catch {} }
  console.log('✅ Admin authenticated')
}

async function ensureAll(minEnroll = 3) {
  await adminLogin()
  console.log('🔍 Fetching classes...')
  const classes = await pb.collection('classes').getFullList()
  if (!classes || classes.length === 0) {
    console.log('⚠️ No classes found. Exiting.')
    return
  }
  console.log(`Found ${classes.length} classes`)

  console.log('🔍 Fetching students...')
  // try users collection filtered by role
  let students = []
  try {
    const res = await pb.collection('users').getList(1, 500, { filter: 'role = "student"' })
    students = res.items || []
  } catch (e) {
    // fallback: get full list from users
    students = await pb.collection('users').getFullList()
  }
  console.log(`Found ${students.length} students`)

  let created = 0
  for (const student of students) {
    try {
      const enrollments = await pb.collection('enrollments').getList(1, 200, { filter: `student = "${student.id}"` })
      const current = enrollments.items.map(it => it.class)
      const need = Math.max(0, minEnroll - current.length)
      if (need <= 0) continue

      // pick classes not already enrolled
      const available = classes.filter(c => !current.includes(c.id))
      for (let i = 0; i < need && i < available.length; i++) {
        const cls = available[i]
        try {
          await pb.collection('enrollments').create({ student: student.id, class: cls.id, enrollment_date: new Date().toISOString(), status: 'active' })
          created++
          console.log(`✅ Enrolled ${student.email} → ${cls.name}`)
        } catch (err) {
          console.warn(`⚠️ Failed to enroll ${student.email} -> ${cls.name}:`, err.message || err)
        }
        await new Promise(r => setTimeout(r, 80))
      }
    } catch (err) {
      console.error('❌ Error processing student', student.email, err.message || err)
    }
  }

  console.log(`\n🎉 Done. Enrollments created: ${created}`)
}

ensureAll().catch(err => { console.error('Main error:', err.message || err); process.exit(1) })
