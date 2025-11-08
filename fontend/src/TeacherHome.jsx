// TeacherHome.jsx
import { useMemo, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import apiFetch from './api'
import pb from './pbClient'
import './home.css'
import UserProfile from './UserProfile'
import TeacherSidebar from './TeacherSidebar'

export default function TeacherHome() {
  const navigate = useNavigate()

  const C = useMemo(() => ({
    ring: '0 0 0 3px rgba(15,176,160,.22)',
  }), [])

  /* =========================
   *  LocalStorage helpers
   * ========================= */
  const LS_ACTIVE_KEY  = 'activeClassId'

  // สร้างพื้นที่ mock ของแต่ละคลาสไว้ให้ Classroom ใช้ต่อ (รองรับ backend ทีหลัง)
  function ensureClassroomStore(classId, name = 'New Class', section = '') {
    const key = `classroom_${classId}`
    if (!localStorage.getItem(key)) {
      const payload = {
        id: classId,
        name,
        section,
        // mock ข้อมูลตัวอย่าง (โพสต์/ประกาศ/งาน) — Classroom ค่อยอ่านไปใช้
        posts: [
          {
            id: `seed_${Date.now()}`,
            type: 'assignment',
            title: `${name} : New Assignment - Matrix`,
            dateLabel: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
            detail: 'แบบฝึกหัด Matrix ชุดที่ 1',
            section,
            dueDate: '',
            dueTime: '',
            point: 10,
            coin: 10,
            youtubeUrl: '',
            otherLink: '',
            files: []
          }
        ]
      }
      localStorage.setItem(key, JSON.stringify(payload))
    }
  }

  // helper: compute coin total for a class from localStorage mock data
  function getCoinsForClass(classId) {
    try {
      const key = `classroom_${classId}`
      const data = JSON.parse(localStorage.getItem(key) || 'null')
      if (!data || !Array.isArray(data.posts)) return 0
      return data.posts.reduce((s, p) => s + (Number(p.coin) || 0), 0)
    } catch (e) { return 0 }
  }

  /* =========================
   *  STATE (database-driven only)
   * ========================= */
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)

  // fetch classes for the current user from backend - database only, no fallback
  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        setLoading(true)
        const res = await apiFetch('/classes/mine')
        if (!res.ok) throw new Error('fetch failed')
        const data = await res.json()
        if (mounted && data?.items) {
          // normalize id to simple number or string
          const items = data.items.map(it => ({ 
            id: it.id || it._id || it.record?.id, 
            name: it.name || it.title || 'Class', 
            section: it.section || '', 
            code: it.code || it.classcode 
          }))
          setClasses(items)
          items.forEach(c => ensureClassroomStore(c.id, c.name, c.section))
        }
      } catch (err) {
        console.error('Failed to fetch classes from API', err)
        // Show error state, no fallback to seed data
        setClasses([])
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => { mounted = false }
  }, [])

  const [modal, setModal] = useState({ open: false, id: null, name: '', section: '' })

  // current user (display only)
  const [currentUser, setCurrentUser] = useState(() => {
    const m = pb.authStore?.model || {}
    const fn = (m.first_name || '').trim()
    const ln = (m.last_name || '').trim()
    const display = [fn, ln].filter(Boolean).join(' ') || m.name || m.username || m.email || ''
    return { display_name: display, role: localStorage.getItem('role') || '' }
  })

  useEffect(() => {
    // prefer authoritative data from backend /api/auth/me when token exists
    const token = pb.authStore?.token || localStorage.getItem('pb_token')
    if (!token) return
    let mounted = true
    ;(async () => {
      try {
        const res = await apiFetch('/auth/me')
        if (!res.ok) throw new Error('no-me')
        const data = await res.json()
        if (!mounted) return
        const u = data?.user || {}
        const fn = (u.first_name || u.firstName || '').trim()
        const ln = (u.last_name || u.lastName || '').trim()
  const display = [fn, ln].filter(Boolean).join(' ') || u.display_name || u.name || u.username || u.email || ''
  const role = u.role || localStorage.getItem('role') || ''
  setCurrentUser({ display_name: display, role })
  if (role) localStorage.setItem('role', role)
      } catch (err) {
        // fallback to pb.authStore.model if /me failed
        const m = pb.authStore?.model
        if (m) {
          const fn = (m.first_name || '').trim()
          const ln = (m.last_name || '').trim()
          const display = [fn, ln].filter(Boolean).join(' ') || m.name || m.username || m.email || ''
          setCurrentUser({ name: display, role: localStorage.getItem('role') || m.role || '' })
        }
      }
    })()
    return () => { mounted = false }
  }, [])

  // เมนู Add + โมดัล Create/Join
  const [showAddMenu, setShowAddMenu] = useState(false)
  const [showCreate, setShowCreate]   = useState(false)
  const [showJoin, setShowJoin]       = useState(false)
  const [createForm, setCreateForm]   = useState({ name: '', room: '' })
  const [joinCode, setJoinCode]       = useState('')

  /* =========================
   *  ACTIONS
   * ========================= */
  const openEdit  = (item) => setModal({ open: true, id: item.id, name: item.name, section: item.section })
  const closeEdit = () => setModal({ open: false, id: null, name: '', section: '' })
  const saveEdit  = () => {
    // Update class in database
    ;(async () => {
      try {
        const res = await apiFetch(`/classes/${modal.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ 
            name: modal.name.trim(), 
            section: modal.section.trim() 
          }),
          headers: { 'Content-Type': 'application/json' }
        })
        if (!res.ok) {
          throw new Error('Failed to update class')
        }
        // Only update UI after successful backend update
        setClasses(prev => prev.map(c => (c.id === modal.id ? { ...c, name: modal.name.trim(), section: modal.section.trim() } : c)))
        // อัปเดต store ของ classroom ด้วย
        try {
          const key = `classroom_${modal.id}`
          const data = JSON.parse(localStorage.getItem(key) || 'null')
          if (data) {
            data.name = modal.name.trim()
            data.section = modal.section.trim()
            localStorage.setItem(key, JSON.stringify(data))
          }
        } catch {}
        closeEdit()
      } catch (err) {
        console.error('Failed to update class:', err)
        alert('Failed to update class. Please try again.')
      }
    })()
  }

  // ลบ class + ลบ store classroom_<id> + ถ้าเป็น active ให้เคลียร์ (database-driven)
  const deleteClass = (id) => {
    if (!confirm('Are you sure you want to delete this class? This action cannot be undone.')) {
      return
    }

    // attempt to delete on backend, then cleanup local state
    ;(async () => {
      try {
        const res = await apiFetch(`/classes/${id}`, { method: 'DELETE' })
        if (!res.ok) {
          throw new Error('Failed to delete class')
        }
        // Only remove from UI after successful deletion
        setClasses(prev => prev.filter(c => c.id !== id))
        localStorage.removeItem(`classroom_${id}`)
        const active = localStorage.getItem(LS_ACTIVE_KEY)
        if (String(active) === String(id)) localStorage.removeItem(LS_ACTIVE_KEY)
      } catch (err) {
        console.error('Failed to delete class on backend:', err)
        alert('Failed to delete class. Please try again.')
      }
    })()
  }

  // ไปหน้า classroom พร้อม remember active class id
  const goClass = (id) => {
    localStorage.setItem(LS_ACTIVE_KEY, String(id))
    navigate('/classroom')
  }

  // Create class → เพิ่มการ์ดใหม่ (database only, no fallback)
  const handleCreate = (e) => {
    e?.preventDefault?.()
    const name = createForm.name.trim() || 'New Class'
    const room = createForm.room.trim() || ''
    
    if (!name) {
      alert('Please enter a class name')
      return
    }
    
    // call backend to create class (admin/teacher only)
    ;(async () => {
      try {
        console.log('[TeacherHome] Creating class:', { name, room })
        const res = await apiFetch('/classes', { 
          method: 'POST', 
          body: JSON.stringify({ name, section: room }), 
          headers: { 'Content-Type': 'application/json' } 
        })
        
        console.log('[TeacherHome] Response status:', res.status)
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}))
          console.error('[TeacherHome] Create class error:', errorData)
          
          if (res.status === 401) {
            alert('Please login first to create a class')
          } else if (res.status === 403) {
            alert('Only teachers and admins can create classes')
          } else {
            alert('Failed to create class: ' + (errorData.message || 'Unknown error'))
          }
          return
        }
        
        const data = await res.json()
        console.log('[TeacherHome] Class created:', data)
        const cls = data?.class || data
        const id = cls.id || cls._id || cls.record?.id
        const item = { id, name: cls.name || name, section: cls.section || room, code: cls.code }
        setClasses(prev => [...prev, item])
        ensureClassroomStore(id, item.name, item.section)
        
        alert('Class created successfully!')
      } catch (err) {
        console.error('[TeacherHome] Create class exception:', err)
        alert('Failed to create class. Please check your connection and try again.')
      } finally {
        setShowCreate(false)
        setCreateForm({ name: '', room: '' })
        setShowAddMenu(false)
      }
    })()
  }

  // Join class → call backend join-by-code, add class to list and navigate
  const handleJoin = (e) => {
    e?.preventDefault?.()
    ;(async () => {
      try {
        const res = await apiFetch('/classes/join-by-code', { method: 'POST', body: JSON.stringify({ classcode: joinCode.trim() }), headers: { 'Content-Type': 'application/json' } })
        if (res.ok) {
          const data = await res.json()
          const cls = data?.class || (data?.enrollment && data.enrollment.class) || null
          if (cls) {
            const id = cls.id || cls._id || cls.record?.id || cls.id
            // add to classes if missing
            setClasses(prev => {
              if (prev.find(p => String(p.id) === String(id))) return prev
              const item = { id, name: cls.name || 'Class', section: cls.section || '' }
              ensureClassroomStore(id, item.name, item.section)
              return [...prev, item]
            })
            localStorage.setItem(LS_ACTIVE_KEY, String(id))
            navigate('/classroom')
          } else {
            // if backend returned enrollment only, try to fetch classes/mine
            try { await apiFetch('/classes/mine') } catch {}
            navigate('/classroom')
          }
        } else {
          // fallback: just navigate
          navigate('/classroom')
        }
      } catch (err) {
        console.warn('Join by code failed', err)
        navigate('/classroom')
      } finally {
        setShowJoin(false)
        setJoinCode('')
        setShowAddMenu(false)
      }
    })()
  }

  // ปุ่มไอคอน
  const IconBtn = ({ title, onClick, children }) => (
    <button className="th-iconbtn" title={title} aria-label={title} onClick={onClick}>
      {children ?? <span className="th-icon-placeholder">◎</span>}
    </button>
  )

  return (
    <div className="th-root th-root-rel">
      {/* ===== Shared Teacher Sidebar ===== */}
      <TeacherSidebar />

      {/* ===== Main ===== */}
      <main className="th-main th-main-rel">
        {/* top-right: avatar + name (shared) */}
        <div className="th-topbar" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <UserProfile />
        </div>

        {/* Cards */}
        <div className="th-card-grid">
          {/* การ์ด Add - ใช้โครงสร้างเหมือนการ์ดปกติ */}
          <div className="th-card" style={{ position:'relative' }}>
            <div className="th-card-head" style={{ background: '#E0E7FF' }}>Add Class</div>
            <div
              className="th-card-body"
              role="button"
              onClick={() => setShowCreate(true)}
              title="Add class"
              style={{ 
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontSize: 48, lineHeight: 1, opacity: 0.6, color: '#6366F1' }}>+</div>
            </div>
            <div className="th-card-foot">
              <div style={{ fontSize: 12, color: '#64748B', marginLeft: 4 }}>Create Class</div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div style={{ 
              gridColumn: '1 / -1', 
              textAlign: 'center', 
              padding: '40px 20px',
              color: '#64748B',
              fontSize: 16
            }}>
              Loading classes...
            </div>
          )}

          {/* Empty State */}
          {!loading && classes.length === 0 && (
            <div style={{ 
              gridColumn: '1 / -1', 
              textAlign: 'center', 
              padding: '40px 20px',
              color: '#64748B',
              fontSize: 16
            }}>
              No classes found. Click the "+" button to create or join a class.
            </div>
          )}

          {/* การ์ดคลาสเรียน */}
          {!loading && classes.map(item => (
            <div key={item.id} className="th-card">
              <div className="th-card-head">{item.name}
                <div className="th-coin-badge" title="coins">💰{getCoinsForClass(item.id)}</div>
              </div>
              <div
                className="th-card-body"
                role="button"
                onClick={() => goClass(item.id)}
                title="เข้าเรียน"
              >
                <span className="th-section">{item.section}</span>
              </div>
              <div className="th-card-foot">
                <div className="th-card-actions">
                  <IconBtn title="report"   onClick={() => console.log('report', item.id)}>📄</IconBtn>
                  <IconBtn title="analytics" onClick={() => console.log('analytics', item.id)}>📊</IconBtn>
                  <IconBtn title="edit"      onClick={() => openEdit(item)}><span className="th-more">⋮</span></IconBtn>
                </div>
                {item.code ? (
                  <div style={{ fontSize: 12, color: '#334155', marginRight: 8 }}>Code: <strong>{item.code}</strong></div>
                ) : null}
                <button className="th-delete" title="Delete class" onClick={() => deleteClass(item.id)}>ⓧ</button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* ===== Modal: Edit Card ===== */}
      {modal.open && (
        <div className="th-modal-backdrop" onClick={closeEdit}>
          <div className="th-modal" onClick={(e) => e.stopPropagation()}>
            <div className="th-modal-title">Edit Class</div>
            <div className="th-modal-body">
              <input
                className="th-input"
                type="text"
                value={modal.name}
                onChange={(e) => setModal(v => ({ ...v, name: e.target.value }))}
                placeholder="Class name"
                onFocus={(e) => (e.target.style.boxShadow = C.ring)}
                onBlur={(e) => (e.target.style.boxShadow = 'none')}
              />
              <input
                className="th-input"
                type="text"
                value={modal.section}
                onChange={(e) => setModal(v => ({ ...v, section: e.target.value }))}
                placeholder="Section"
                onFocus={(e) => (e.target.style.boxShadow = C.ring)}
                onBlur={(e) => (e.target.style.boxShadow = 'none')}
              />
            </div>
            <div className="th-modal-actions">
              <button className="th-btn-cancel" onClick={closeEdit}>cancel</button>
              <button className="th-btn-save" onClick={saveEdit}>save</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Modal: Create Class ===== */}
      {showCreate && (
        <div className="th-modal-backdrop" onClick={() => setShowCreate(false)}>
          <form 
            className="th-modal" 
            onClick={(e) => e.stopPropagation()} 
            onSubmit={handleCreate}
            style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              borderRadius: 20,
              maxWidth: 400,
              width: '90%'
            }}
          >
            <div 
              className="th-modal-title" 
              style={{ 
                color: 'white',
                fontSize: 18,
                fontWeight: 600,
                textAlign: 'center',
                paddingTop: 24,
                paddingBottom: 16
              }}
            >
              Create Class
            </div>
            <div className="th-modal-body" style={{ padding: '0 24px 20px' }}>
              <input
                className="th-input"
                type="text"
                placeholder="Class name"
                value={createForm.name}
                onChange={(e)=>setCreateForm(v=>({...v, name:e.target.value}))}
                style={{
                  background: 'rgba(255,255,255,0.95)',
                  border: 'none',
                  borderRadius: 12,
                  padding: '14px 16px',
                  fontSize: 15,
                  marginBottom: 12,
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
              <input
                className="th-input"
                type="text"
                placeholder="Section"
                value={createForm.room}
                onChange={(e)=>setCreateForm(v=>({...v, room:e.target.value}))}
                style={{
                  background: 'rgba(255,255,255,0.95)',
                  border: 'none',
                  borderRadius: 12,
                  padding: '14px 16px',
                  fontSize: 15,
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <div className="th-modal-actions" style={{ display: 'flex', padding: 0, gap: 0 }}>
              <button 
                type="button" 
                className="th-btn-cancel" 
                onClick={()=>setShowCreate(false)}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.2)',
                  color: 'white',
                  border: 'none',
                  padding: '16px',
                  fontSize: 16,
                  fontWeight: 500,
                  cursor: 'pointer',
                  borderBottomLeftRadius: 20,
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.3)'}
                onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
              >
                cancel
              </button>
              <button 
                type="submit" 
                className="th-btn-save"
                style={{
                  flex: 1,
                  background: '#4ade80',
                  color: 'white',
                  border: 'none',
                  padding: '16px',
                  fontSize: 16,
                  fontWeight: 600,
                  cursor: 'pointer',
                  borderBottomRightRadius: 20,
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = '#22c55e'}
                onMouseLeave={(e) => e.target.style.background = '#4ade80'}
              >
                save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===== Join Class ===== */}
      {showJoin && (
        <div className="th-modal-backdrop" onClick={() => setShowJoin(false)}>
          <form className="th-modal th-modal-sm" onClick={(e) => e.stopPropagation()} onSubmit={handleJoin}>
            <div className="th-modal-title">Join Class</div>
            <div className="th-modal-body">
              <input
                className="th-input"
                type="text"
                placeholder="Enter class code"
                value={joinCode}
                onChange={(e)=>setJoinCode(e.target.value)}
                onFocus={(e)=>(e.target.style.boxShadow=C.ring)}
                onBlur={(e)=>(e.target.style.boxShadow='none')}
              />
            </div>
            <div className="th-modal-actions">
              <button type="button" className="th-btn-cancel" onClick={()=>setShowJoin(false)}>cancel</button>
              <button type="submit" className="th-btn-save">Join</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
