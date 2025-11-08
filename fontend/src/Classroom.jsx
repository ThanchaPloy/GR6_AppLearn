// src/Classroom.jsx
import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import './classroom.css'
import pb from './pbClient'
import apiFetch from './api'
import StudentSidebar from './StudentSidebar'
import TeacherSidebar from './TeacherSidebar'
import UserProfile from './UserProfile'

export default function Classroom() {
  const navigate = useNavigate()
  const location = useLocation()

  // ---------------- Tabs state ----------------
  const [tab, setTab] = useState('classroom')

  // ---------------- Profile (display only) ----------------
  const [currentUser, setCurrentUser] = useState(() => ({
    display_name: (() => {
      const m = pb.authStore?.model || {}
      const fn = (m.first_name || '').trim()
      const ln = (m.last_name || '').trim()
      return [fn, ln].filter(Boolean).join(' ') || m.name || m.username || m.email || ''
    })(),
    role: localStorage.getItem('role') || '',
  }))

  useEffect(() => {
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
        const m = pb.authStore?.model
        if (m) {
          const fn = (m.first_name || '').trim()
          const ln = (m.last_name || '').trim()
          const display = [fn, ln].filter(Boolean).join(' ') || m.name || m.username || m.email || ''
          setCurrentUser({ display_name: display, role: localStorage.getItem('role') || m.role || '' })
        }
      }
    })()
    return () => { mounted = false }
  }, [])

  // ---------------- Meet modal (ปุ่มขวาบนยังเป็น Create meet) ----------------
  const [showMeet, setShowMeet] = useState(false)
  const [meetForm, setMeetForm] = useState({ topic: '', time: '' })

  const handleCreateMeet = async (e) => {
    e?.preventDefault?.()
    const topic = meetForm.topic.trim() || 'Class Meet'
    const time = meetForm.time.trim() || new Date().toISOString().slice(0, 16)
    
    try {
      const payload = {
        type: 'meeting',
        title: topic,
        detail: `Meeting: ${topic}`,
        start_date: time,
        end_date: time,
        link: ''
      }
      
      const apiRes = await createPostToAPI(payload)
      
      if (apiRes.ok) {
        const id = apiRes.id || 'local_' + Date.now()
        const meetingCode = apiRes.meeting_code || 'MEET' + Math.random().toString(36).substr(2, 4).toUpperCase()
        
        // Add to posts feed
        setPosts(prev => [{
          id,
          type: 'meeting',
          title: topic,
          dateLabel: new Date(time).toLocaleString('en-US', { 
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
          }),
          detail: `Meeting: ${topic}`,
          section: '',
          meetingCode,
          meetingLink: '',
        }, ...prev])
        
        setShowMeet(false)
        setMeetForm({ topic: '', time: '' })
        
        // Optionally navigate to meet page with the code
        navigate(`/meet?topic=${encodeURIComponent(topic)}&code=${meetingCode}`)
      } else {
        alert('Failed to create meeting: ' + (apiRes.error || 'Unknown error'))
      }
    } catch (error) {
      console.error('Error creating meeting:', error)
      alert('Error creating meeting: ' + error.message)
    }
  }

  // ---------------- Create (Assignment/Material) modal ----------------
  const [showCreate, setShowCreate] = useState(false)
  const [createType, setCreateType] = useState('assignment') // 'assignment' | 'material'

  // ฟอร์ม Assignment
  const [assignForm, setAssignForm] = useState({
    name: '', detail: '', section: 'M4/1',
    dueDate: '', dueTime: '',
    point: '', coin: '',
    youtubeUrl: '',
    otherLink: '',
    files: [] // FileList
  })
  // ฟอร์ม Material
  const [materialForm, setMaterialForm] = useState({
    name: '', detail: '', section: 'M4/1',
    youtubeUrl: '',
    otherLink: '',
    files: [] // FileList
  })

  // ฟอร์ม Announcement
  const [announcementForm, setAnnouncementForm] = useState({ title: '', message: '' })

  // ---------------- Feed ----------------
  const [posts, setPosts] = useState([
    {
      id: 'p1',
      assignmentId: 'matrix',
      type: 'assignment',
      title: 'Thanchanok Konsuag : New Assignment - Matrix',
      dateLabel: '3 Oct. 2025, 23:59',
      detail: 'Description..........................',
      section: 'M4/1',
      dueDate: '2025-10-10',
      dueTime: '23:59',
      point: 10,
      coin: 10,
      youtubeUrl: '',
      otherLink: '',
      files: [
        { name: 'Matrix.pdf', type: 'application/pdf', url: '#', label: 'PDF' },
        { name: 'Matrix.mp4', type: 'video/mp4', url: '#', label: 'Video' },
      ],
    },
    {
      id: 'p2',
      type: 'material',
      title: 'Thanchanok Konsuag : New Material - Matrix',
      dateLabel: '26 Sep. 2025',
      detail: 'สไลด์ Matrix บทที่ 1-2',
      section: 'M4/1',
      youtubeUrl: '',
      otherLink: '',
      files: [],
    }
  ])

  // ---------------- Active class info ----------------
  const [classInfo, setClassInfo] = useState({ id: null, name: 'Class', code: '' })

  useEffect(() => {
    try {
      let active = localStorage.getItem('activeClassId')
      
      // Clean classId - remove any :1 suffix
      if (active && active.includes(':')) {
        active = active.split(':')[0]
        localStorage.setItem('activeClassId', active) // Update localStorage with clean ID
      }
      
      if (active) {
        ;(async () => {
          try {
            // 1. ดึงข้อมูล class
            const classRes = await apiFetch(`/classes/${active}`)
            let classData = { id: active, name: 'Class', code: '' }
            if (classRes.ok) {
              const data = await classRes.json()
              const cls = data?.class || data
              classData = { 
                id: cls.id || active, 
                name: cls.name || 'Class',
                code: cls.code || ''
              }
            }
            setClassInfo(classData)

            // 2. ดึง announcements, assignments, materials และ meetings มารวมกัน
            const allPosts = []

            // ดึง announcements
            try {
              const announcementsRes = await apiFetch(`/announcements/class/${active}`)
              if (announcementsRes.ok) {
                const aData = await announcementsRes.json()
                const announcements = aData?.items || []
                announcements.forEach(ann => {
                  allPosts.push({
                    id: ann.id,
                    type: 'announcement',
                    title: ann.title || 'Announcement',
                    dateLabel: new Date(ann.created).toLocaleString('en-US', { 
                      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                    }),
                    detail: ann.content || '',
                    section: '',
                  })
                })
              }
            } catch (err) {
              console.warn('Error fetching announcements:', err)
            }

            // ดึง assignments
            try {
              const assignmentsRes = await apiFetch(`/assignments/class/${active}`)
              if (assignmentsRes.ok) {
                const aData = await assignmentsRes.json()
                const assignments = aData?.items || []
                
                // บันทึกข้อมูล assignments ลง localStorage สำหรับ AssignmentDetail
                const assignmentsForStorage = assignments.map(assign => ({
                  id: assign.id,
                  title: assign.title,
                  description: assign.description,
                  points: assign.points,
                  due_date: assign.due_date,
                  due_time: assign.due_time || '23:59',
                  created: assign.created,
                  teacher: assign.teacher,
                  author: assign.expand?.teacher?.name || assign.expand?.teacher?.email || 'Unknown Teacher',
                  class: assign.class,
                  files: assign.files || []
                }))
                localStorage.setItem('assignments', JSON.stringify(assignmentsForStorage))
                console.log('Saved assignments to localStorage:', assignmentsForStorage)

                assignments.forEach(assign => {
                  // แยก links จาก description ถ้ามี
                  let description = assign.description || '';
                  let youtubeUrl = '';
                  let otherLink = '';
                  let section = '';

                  // ถ้ามี Links: ใน description ให้แยกออก
                  const linksMatch = description.match(/\n\nLinks:\n(.+)$/s);
                  if (linksMatch) {
                    description = description.replace(/\n\nLinks:\n(.+)$/s, '');
                    const linksText = linksMatch[1];
                    const youtubeMatch = linksText.match(/YouTube: (.+)/);
                    const linkMatch = linksText.match(/Link: (.+)/);
                    const sectionMatch = linksText.match(/Section: (.+)/);
                    
                    if (youtubeMatch) youtubeUrl = youtubeMatch[1].trim();
                    if (linkMatch) otherLink = linkMatch[1].trim();
                    if (sectionMatch) section = sectionMatch[1].trim();
                  }

                  allPosts.push({
                    id: assign.id,
                    type: 'assignment',
                    title: assign.title || 'Assignment',
                    dateLabel: assign.due_date ? new Date(assign.due_date).toLocaleString('en-US', { 
                      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                    }) : 'No due date',
                    detail: description,
                    section: section || 'M4/1',
                    dueDate: assign.due_date || '',
                    dueTime: '',
                    point: assign.points || 0,
                    coin: 0,
                    youtubeUrl: youtubeUrl,
                    otherLink: otherLink,
                    files: [],
                  })
                })
              }
            } catch (err) {
              console.warn('Error fetching assignments:', err)
            }

            // ดึง materials
            try {
              const materialsRes = await apiFetch(`/materials/class/${active}`)
              if (materialsRes.ok) {
                const mData = await materialsRes.json()
                const materials = mData?.materials || []
                materials.forEach(material => {
                  // แยก links จาก JSON ถ้ามี
                  let youtubeUrl = '';
                  let otherLink = '';
                  
                  try {
                    if (material.links) {
                      const links = typeof material.links === 'string' 
                        ? JSON.parse(material.links) 
                        : material.links;
                      youtubeUrl = links.youtubeUrl || '';
                      otherLink = links.otherLink || '';
                    }
                  } catch (e) {
                    console.warn('Error parsing material links:', e);
                  }

                  allPosts.push({
                    id: material.id,
                    type: 'material',
                    title: material.title || 'Material',
                    dateLabel: new Date(material.created).toLocaleString('en-US', { 
                      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                    }),
                    detail: material.description || '',
                    section: '',
                    youtubeUrl: youtubeUrl,
                    otherLink: otherLink,
                    files: [],
                  })
                })
              }
            } catch (err) {
              console.warn('Error fetching materials:', err)
            }

            // ดึง meetings
            try {
              const meetingsRes = await apiFetch(`/meetings/class/${active}`)
              if (meetingsRes.ok) {
                const mData = await meetingsRes.json()
                const meetings = mData?.meetings || []
                meetings.forEach(meeting => {
                  allPosts.push({
                    id: meeting.id,
                    type: 'meeting',
                    title: meeting.title || 'Meeting',
                    dateLabel: new Date(meeting.start_date).toLocaleString('en-US', { 
                      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
                    }),
                    detail: meeting.desciption || '',
                    section: '',
                    meetingCode: meeting.meeting_code || '',
                    meetingLink: meeting.meeting_link || '',
                  })
                })
              }
            } catch (err) {
              console.warn('Error fetching meetings:', err)
            }

            // เรียงตามวันที่ล่าสุด
            allPosts.sort((a, b) => {
              const dateA = new Date(a.dateLabel || 0)
              const dateB = new Date(b.dateLabel || 0)
              return dateB - dateA
            })
            
            setPosts(allPosts)
          } catch (err) {
            console.error('Error fetching classroom data:', err)
            setClassInfo({ id: active, name: 'Class', code: '' })
          }
        })()
      }
    } catch (e) {
      console.error('Error in classroom useEffect:', e)
    }
  }, [])

  // ---------------- UI Helpers ----------------
  const IconBtn = ({ title, onClick, children }) => (
    <button
      className="th-iconbtn"
      title={title}
      aria-label={title}
      onClick={onClick}
      style={{
        background: 'linear-gradient(180deg,#fff, #f3f6ff)',
        border: '1px solid #e5e7eb',
        boxShadow: '0 6px 18px rgba(15,23,42,.06)',
      }}
    >
      {children ?? <span className="th-icon-placeholder">◎</span>}
    </button>
  )

  const SoftBtn = ({ children, onClick, title, type }) => (
    <button
      type={type}
      title={title}
      onClick={onClick}
      style={{
        height: 36,
        padding: '0 16px',
        borderRadius: 999,
        border: '1px solid rgba(15,23,42,.08)',
        background: 'linear-gradient(180deg,#ffffff,#f7faff)',
        boxShadow: '0 8px 24px rgba(15,23,42,.08)',
        fontWeight: 700,
        color: '#1f2937',
        cursor: 'pointer'
      }}
    >
      {children}
    </button>
  )

  const PrimaryBtn = ({ children, onClick, title, type }) => (
    <button
      type={type}
      title={title}
      onClick={onClick}
      style={{
        height: 36,
        padding: '0 16px',
        borderRadius: 12,
        border: 0,
        background: 'linear-gradient(180deg,#6366f1,#4f46e5)',
        boxShadow: '0 10px 26px rgba(79,70,229,.35)',
        color: '#fff',
        fontWeight: 700,
        cursor: 'pointer'
      }}
    >
      {children}
    </button>
  )

  const DangerBtn = ({ children, onClick, title }) => (
    <button
      title={title}
      onClick={onClick}
      style={{
        height: 32,
        padding: '0 12px',
        borderRadius: 10,
        border: 0,
        background: 'linear-gradient(180deg,#ef4444,#dc2626)',
        boxShadow: '0 10px 26px rgba(239,68,68,.35)',
        color: '#fff',
        fontWeight: 700,
        cursor: 'pointer'
      }}
    >
      {children}
    </button>
  )

  const Chip = ({ children, color = '#e2e8f0' }) => (
    <span
      style={{
        display: 'inline-block',
        padding: '4px 10px',
        borderRadius: 999,
        background: color,
        fontSize: 12,
        fontWeight: 700,
        color: '#0f172a'
      }}
    >
      {children}
    </span>
  )

  function getYouTubeId(url = '') {
    const m = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|shorts\/|watch\?v=|v\/|.*[?&]v=))([a-zA-Z0-9_-]{6,})/
    )
    return m ? m[1] : null
  }

  // แปลง FileList -> attachments ที่เปิดดูได้ (objectURL)
  function toAttachments(fileList) {
    try {
      return Array.from(fileList || []).map((f) => ({
        name: f.name,
        type: f.type || '',
        size: f.size || 0,
        url: URL.createObjectURL(f),
      }))
    } catch {
      return []
    }
  }
  const typeLabel = (mime = '', name = '') => {
    if (mime.startsWith('image/')) return 'Image'
    if (mime.startsWith('video/')) return 'Video'
    if (mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'PDF'
    if (/\.docx?$/.test(name.toLowerCase())) return 'Doc'
    if (/\.pptx?$/.test(name.toLowerCase())) return 'Slide'
    if (/\.xlsx?$/.test(name.toLowerCase())) return 'Sheet'
    if (/\.txt$/.test(name.toLowerCase())) return 'Text'
    return 'File'
  }

  // ---------------- Clipboard ----------------
  const copyCode = async () => {
    const codeText = classInfo?.code || 'N/A'
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codeText)
      } else {
        const ta = document.createElement('textarea')
        ta.value = codeText
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      alert(`Copied: ${codeText}`)
    } catch {
      alert('Copy failed')
    }
  }

  // ---------------- Sync Tab with URL ----------------
  useEffect(() => {
    const p = location.pathname
    if (p.startsWith('/assignments/teacher') || p.startsWith('/classroom/assignments') || p.startsWith('/assignments/review')) {
      setTab('assignments')
    } else if (p.startsWith('/classroom/members')) setTab('members')
    else if (p.startsWith('/classroom/grades')) setTab('grades')
    else if (p.startsWith('/classroom/dashboard')) setTab('dashboard')
    else setTab('classroom')
  }, [location.pathname])

  // ---------------- API functions ----------------
  async function createPostToAPI(payload) {
    try {
      let classId = classInfo.id || localStorage.getItem('activeClassId')
      
      // Clean classId - remove any :1 suffix that might be appended
      if (classId && classId.includes(':')) {
        classId = classId.split(':')[0]
      }
      
      if (!classId) {
        console.error('No active class ID')
        return { ok: false, error: 'No active class ID' }
      }

      console.log('Creating post with classId:', classId, 'type:', payload.type)

      if (payload.type === 'assignment') {
        // สร้าง FormData สำหรับไฟล์
        const formData = new FormData();
        formData.append('title', payload.title);
        formData.append('description', payload.detail);
        formData.append('class', classId);
        formData.append('section', payload.section || '');
        formData.append('dueDate', payload.dueDate || '');
        formData.append('dueTime', payload.dueTime || '');
        formData.append('points', payload.point || 0);
        formData.append('youtubeUrl', payload.youtubeUrl || '');
        formData.append('otherLink', payload.otherLink || '');

        // เพิ่มไฟล์ถ้ามี
        if (payload.files && payload.files.length > 0) {
          for (let i = 0; i < payload.files.length; i++) {
            formData.append('attachments', payload.files[i]);
          }
        }

        const response = await apiFetch('/assignments', {
          method: 'POST',
          body: formData // ไม่ใส่ Content-Type ให้ browser เซ็ตเอง
        })
        
        if (response.ok) {
          const data = await response.json()
          return { ok: true, id: data.assignment?.id }
        }
        throw new Error('Assignment creation failed')
        
      } else if (payload.type === 'material') {
        // สร้าง FormData สำหรับไฟล์
        const formData = new FormData();
        formData.append('title', payload.title);
        formData.append('description', payload.detail);
        formData.append('class', classId);
        formData.append('youtubeUrl', payload.youtubeUrl || '');
        formData.append('otherLink', payload.otherLink || '');

        // เพิ่มไฟล์ถ้ามี
        if (payload.files && payload.files.length > 0) {
          for (let i = 0; i < payload.files.length; i++) {
            formData.append('file', payload.files[i]);
          }
        }

        const response = await apiFetch('/materials', {
          method: 'POST',
          body: formData
        })
        
        if (response.ok) {
          const data = await response.json()
          return { ok: true, id: data.material?.id }
        }
        throw new Error('Material creation failed')
        
      } else if (payload.type === 'meeting') {
        const response = await apiFetch('/meetings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: payload.title,
            desciption: payload.detail,
            start_date: payload.start_date,
            end_date: payload.end_date,
            class: classId,
            link: payload.link
          })
        })
        
        if (response.ok) {
          const data = await response.json()
          return { ok: true, id: data.meeting?.id, meeting_code: data.meeting?.meeting_code }
        }
        throw new Error('Meeting creation failed')
        
      } else if (payload.type === 'announcement') {
        const response = await apiFetch('/announcements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: payload.title,
            content: payload.detail || payload.content,
            class: classId,
          })
        })
        
        if (response.ok) {
          const data = await response.json()
          return { ok: true, id: data.announcement?.id }
        }
        throw new Error('Announcement creation failed')
      }
      
      return { ok: false, error: 'Unknown post type' }
    } catch (error) {
      console.error('Error creating post:', error)
      return { ok: false, error: error.message }
    }
  }

  // ---------------- Submit Create ----------------
  const submitCreate = async (e) => {
    e?.preventDefault?.()
    
    try {
      if (createType === 'assignment') {
        const payload = {
          type: 'assignment',
          title: assignForm.name.trim() || 'Untitled Assignment',
          detail: assignForm.detail.trim(),
          section: assignForm.section,
          dueDate: assignForm.dueDate || '',
          dueTime: assignForm.dueTime || '',
          point: assignForm.point ? Number(assignForm.point) : 0,
          coin: assignForm.coin ? Number(assignForm.coin) : 0,
          youtubeUrl: assignForm.youtubeUrl.trim(),
          otherLink: assignForm.otherLink.trim(),
          files: assignForm.files // ส่ง FileList จริงๆ ไม่ใช่ toAttachments
        }
        
        const apiRes = await createPostToAPI(payload)
        
        if (apiRes.ok) {
          // Success - refresh the feed by refetching all posts
          window.location.reload() // Simple refresh for now
        } else {
          alert('Failed to create assignment: ' + (apiRes.error || 'Unknown error'))
        }
        
        setShowCreate(false)
        setAssignForm({ name:'', detail:'', section:'M4/1', dueDate:'', dueTime:'', point:'', coin:'', youtubeUrl:'', otherLink:'', files:[] })
        
      } else if (createType === 'material') {
        const payload = {
          type: 'material',
          title: materialForm.name.trim() || 'Untitled Material',
          detail: materialForm.detail.trim(),
          section: materialForm.section,
          youtubeUrl: materialForm.youtubeUrl.trim(),
          otherLink: materialForm.otherLink.trim(),
          files: materialForm.files // ส่ง FileList จริงๆ ไม่ใช่ toAttachments
        }
        
        const apiRes = await createPostToAPI(payload)
        
        if (apiRes.ok) {
          // Success - refresh the feed
          window.location.reload()
        } else {
          alert('Failed to create material: ' + (apiRes.error || 'Unknown error'))
        }
        
        setShowCreate(false)
        setMaterialForm({ name:'', detail:'', section:'M4/1', youtubeUrl:'', otherLink:'', files:[] })
      }
    } catch (error) {
      console.error('Error submitting create:', error)
      alert('Error: ' + error.message)
    }
  }

  // ---------------- Post Card (หน้าฟีด) ----------------
  const PostCard = ({ post, onOpen }) => {
    const [open, setOpen] = useState(false)
    const ytid = getYouTubeId(post.youtubeUrl)

    const headBg = post.type === 'assignment'
      ? 'linear-gradient(180deg,#eef2ff,#e0e7ff)'
      : post.type === 'announcement'
      ? 'linear-gradient(180deg,#fef3c7,#fde68a)'
      : post.type === 'meeting'
      ? 'linear-gradient(180deg,#fce7f3,#f3e8ff)'
      : 'linear-gradient(180deg,#e6fffa,#d1fae5)'

    const badge = post.type === 'assignment'
      ? <Chip color="#e0e7ff">Assignment</Chip>
      : post.type === 'announcement'
      ? <Chip color="#fcd34d">Announcement</Chip>
      : post.type === 'meeting'
      ? <Chip color="#e9d5ff">Meeting</Chip>
      : <Chip color="#dcfce7">Material</Chip>

    const handleDelete = async () => {
      if (confirm('Delete this post?')) {
        try {
          let endpoint = '';
          if (post.type === 'assignment') endpoint = `/assignments/${post.id}`;
          else if (post.type === 'material') endpoint = `/materials/${post.id}`;
          else if (post.type === 'meeting') endpoint = `/meetings/${post.id}`;
          else if (post.type === 'announcement') endpoint = `/announcements/${post.id}`;
          
          if (endpoint) {
            const response = await apiFetch(endpoint, { method: 'DELETE' });
            
            if (response.ok) {
              setPosts(prev => prev.filter(p => p.id !== post.id));
              alert('Post deleted successfully!');
            } else {
              alert('Failed to delete post');
            }
          } else {
            // Fallback for unknown types
            setPosts(prev => prev.filter(p => p.id !== post.id));
          }
        } catch (error) {
          console.error('Error deleting post:', error);
          alert('Error deleting post: ' + error.message);
        }
      }
    }

    return (
      <div
        className="th-card"
        style={{
          width: '100%',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 16px 40px rgba(15,23,42,.10)',
        }}
      >
        {/* Header */}
        <div
          onClick={() => {
            if (post.type === 'assignment' && onOpen) {
              onOpen() // เรียกเปิดหน้า assignment detail
            } else {
              setOpen(o => !o) // แสดง/ซ่อนรายละเอียดแบบเดิม
            }
          }}
          style={{
            padding: '14px 18px',
            background: headBg,
            cursor: 'pointer'
          }}
        >
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:12 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {post.title}
            </div>
            <div style={{ display:'flex', gap:10, alignItems:'center' }}>
              {badge}
              {currentUser?.role !== 'student' ? (
                <DangerBtn title="Delete" onClick={(e)=>{ e.stopPropagation(); handleDelete(); }}>Delete</DangerBtn>
              ) : null}
            </div>
          </div>

          {/* sub header row: points left, due right (สำหรับ assignment) */}
          {post.type === 'assignment' && (
            <div style={{ display:'flex', justifyContent:'space-between', marginTop:8, fontSize:13, color:'#374151' }}>
              <div>{(post.point ?? 0)} points</div>
              <div>Due {post.dueDate ? new Date(post.dueDate + 'T' + (post.dueTime || '00:00')).toLocaleString('en-GB', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '-'}</div>
            </div>
          )}
          {post.type === 'announcement' && (
            <div style={{ marginTop:6, fontSize:12, color:'#64748b' }}>{post.dateLabel}</div>
          )}
          {post.type === 'material' && (
            <div style={{ marginTop:6, fontSize:12, color:'#64748b' }}>{post.dateLabel} • {post.section}</div>
          )}
          {post.type === 'meeting' && (
            <div style={{ marginTop:8, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:12, color:'#64748b' }}>{post.dateLabel}</div>
              {post.meetingCode && (
                <div style={{ 
                  background:'rgba(139,69,19,0.1)', 
                  border:'1px solid #d97706', 
                  borderRadius:8, 
                  padding:'4px 8px', 
                  fontSize:12, 
                  fontWeight:700, 
                  color:'#92400e' 
                }}>
                  Code: {post.meetingCode}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        {open && (
          <div style={{ padding: 18, background: '#ffffff' }}>
            {/* ไฟล์แนบเป็นการ์ด คลิกเปิดในแท็บใหม่ */}
            {!!post.files?.length && (
              <>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:14, marginBottom:14 }}>
                  {post.files.map((f, i) => {
                    const label = f.label || typeLabel(f.type, f.name)
                    return (
                      <a key={i} href={f.url || '#'} target="_blank" rel="noreferrer"
                        style={{
                          textDecoration:'none',
                          background:'#fff',
                          borderRadius:18,
                          padding:'14px 16px',
                          boxShadow:'0 10px 26px rgba(15,23,42,.10)',
                          display:'block',
                          border:'1px solid #e5e7eb'
                        }}>
                        <div style={{ fontWeight:700, color:'#111', marginBottom:6, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                          {f.name}
                        </div>
                        <div style={{ fontSize:12, color:'#64748b' }}>{label}</div>
                      </a>
                    )
                  })}
                </div>
              </>
            )}

            {/* รายละเอียดข้อความ */}
            {post.detail && (
              <>
                <div style={{ height:1, background:'rgba(0,0,0,.08)', margin:'6px 0 12px' }} />
                <div style={{ color:'#0f172a', lineHeight:1.6 }}>{post.detail}</div>
              </>
            )}

            {/* YouTube embed */}
            {ytid && (
              <div style={{ marginTop: 14 }}>
                <div style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: 12,
                  overflow: 'hidden',
                  boxShadow: '0 12px 30px rgba(15,23,42,.15)',
                  background: '#000'
                }}>
                  <iframe
                    title="youtube"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    src={`https://www.youtube.com/embed/${ytid}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </div>
            )}

            {/* ลิงก์อื่น */}
            {post.otherLink && (
              <div style={{ marginTop:12 }}>
                <a href={post.otherLink} target="_blank" rel="noreferrer" style={{ color:'#2563eb', wordBreak:'break-all' }}>
                  {post.otherLink}
                </a>
              </div>
            )}

            {/* กล่องคอมเมนต์ (UI) */}
            <div style={{ height:1, background:'rgba(0,0,0,.08)', margin:'14px 0' }} />
            <div style={{ fontSize:14, color:'#374151', marginBottom:8 }}>Class comments</div>
            <div style={{ display:'grid', gridTemplateColumns:'28px 1fr 32px', alignItems:'center', gap:10 }}>
              <div style={{ width:28, height:28, borderRadius:14, background:'#A3E887', display:'grid', placeItems:'center' }}>🙂</div>
              <input className="th-input" placeholder="Write a comment..." style={{ height:38, borderRadius:12 }} />
              <div style={{ color:'#3b82f6', fontWeight:700, textAlign:'center' }}>➤</div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Check user role for sidebar selection
  const userRole = currentUser.role || localStorage.getItem('role') || '';
  const isStudent = userRole.toLowerCase() === 'student';

  return (
    <div className="th-root">
      {/* ===== Sidebar (switch by role) ===== */}
      {isStudent ? <StudentSidebar /> : <TeacherSidebar />}

      {/* ===== Main ===== */}
      <main className="th-main th-main-rel">
        {/* Topbar */}
        <div className="th-topbar" style={{ justifyContent: 'flex-end', display: 'flex', gap: 10, alignItems: 'center' }}>
          <UserProfile />
        </div>

        {/* Tabs + Create */}
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', margin: '6px 0 12px' }}>
          {[
            ['classroom',   'Classroom',   () => navigate('/classroom')],
            ['assignments', 'Assignments', () => navigate('/assignments/review')],
            ['members',     'Members',     () => navigate('/classroom/members', { state: { classId: classInfo.id || localStorage.getItem('activeClassId') } })],
            ['grades',      'Grades',      () => navigate('/classroom/grades', { state: { classId: classInfo.id || localStorage.getItem('activeClassId') } })],
            ['dashboard',   'Dashboard',   () => navigate('/classroom/dashboard', { state: { classId: classInfo.id || localStorage.getItem('activeClassId') } })],
          ].map(([key, label, go]) => {
            const active = tab === key
            return (
              <button
                key={key}
                onClick={go}
                style={{
                  background: 'transparent',
                  border: 0,
                  padding: '10px 6px',
                  fontWeight: 700,
                  letterSpacing: .2,
                  color: active ? '#111827' : '#334155',
                  borderBottom: `3px solid ${active ? '#6366f1' : 'transparent'}`,
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            )
          })}

          <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
            {currentUser?.role !== 'student' && (
              <>
                <SoftBtn
                  title="Create assignment/material"
                  onClick={() => { setCreateType('assignment'); setShowCreate(true) }}
                >
                  + Create
                </SoftBtn>
                <PrimaryBtn title="Create meet" onClick={() => setShowMeet(true)}>
                  Create meet
                </PrimaryBtn>
              </>
            )}
          </div>
        </div>

        {/* Header */}
        <section className="th-card" style={{
          width: '100%',
          background: 'linear-gradient(135deg,#b58cff,#8ea5ff)',
          color: '#fff',
          borderRadius: 18,
          padding: 22,
          height: 140,
          position: 'relative',
          boxShadow: '0 22px 50px rgba(15,23,42,.25)',
        }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{classInfo.name}</div>
        </section>

        {/* Grid 2 columns */}
        <div className="classroom-layout">
          {/* Left */}
          <aside className="classroom-sidebar">
            {/* Meet (ซ้ายเป็น Join) */}
            <div className="th-card" style={{ padding: 14, borderRadius: 16, boxShadow:'0 14px 36px rgba(15,23,42,.12)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: '#E9F0FF', display: 'grid', placeItems: 'center' }}>🎥</div>
                  <div style={{ fontWeight: 700 }}>Meet</div>
                </div>
                <PrimaryBtn title="Join meet" onClick={() => navigate('/meet')}>Join</PrimaryBtn>
              </div>
            </div>

            {/* Class code */}
            <div className="th-card" style={{ padding: 14, borderRadius: 16, boxShadow:'0 14px 36px rgba(15,23,42,.12)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#7A8BA6', marginBottom: 8 }}>
                <span>Class code</span>
                <button onClick={copyCode} title="Copy" style={{ background: 'transparent', border: 0, fontSize: 18, cursor: 'pointer' }}>
                  📋
                </button>
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#111' }}>{classInfo.code || 'N/A'}</div>
            </div>
          </aside>

          {/* Right: Feed */}
          <section className="classroom-feed">
            {/* Post box (Announcement) - แบบเต็ม */}
            <div className="th-card" style={{
              padding: '10px 5px',
              borderRadius: 16,
              boxShadow:'0 14px 36px rgba(15,23,42,.12)',
              width: '100%',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <div style={{ width: 30, height: 30, borderRadius: 16, background: '#A3E887', display: 'grid', placeItems: 'center' }}>🙂</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#374151' }}>Share an announcement</div>
              </div>
              <textarea 
                className="th-input" 
                placeholder="Announce something to your class..." 
                style={{ 
                  height: 80, 
                  borderRadius: 12, 
                  resize: 'vertical',
                  width: '100%',
                  marginBottom: 10
                }}
                value={announcementForm.title}
                onChange={(e) => setAnnouncementForm(v => ({ ...v, title: e.target.value }))}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={async () => {
                    if (!announcementForm.title.trim()) {
                      alert('Please enter announcement text')
                      return
                    }
                    let classId = localStorage.getItem('activeClassId')
                    
                    // Clean classId - remove any :1 suffix
                    if (classId && classId.includes(':')) {
                      classId = classId.split(':')[0]
                    }
                    
                    if (!classId) {
                      alert('No class selected')
                      return
                    }
                    try {
                      const res = await apiFetch('/announcements', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          title: announcementForm.title.trim(),
                          content: announcementForm.message || '',
                          class: classId,
                        })
                      })
                      if (res.ok) {
                        const data = await res.json()
                        const newAnnouncement = data?.announcement || {
                          id: 'a' + Date.now(),
                          title: announcementForm.title,
                          content: announcementForm.message,
                          created: new Date().toISOString(),
                        }
                        setPosts(prev => [{
                          id: newAnnouncement.id,
                          type: 'announcement',
                          title: newAnnouncement.title,
                          dateLabel: new Date(newAnnouncement.created).toLocaleString('en-US'),
                          detail: newAnnouncement.content || '',
                          section: '',
                        }, ...prev])
                        setAnnouncementForm({ title: '', message: '' })
                        alert('Announcement posted!')
                      } else {
                        alert('Failed to post announcement')
                      }
                    } catch (err) {
                      console.error('Error posting announcement:', err)
                      alert('Error posting announcement')
                    }
                  }}
                  style={{
                    background: 'linear-gradient(180deg,#6366f1,#4f46e5)',
                    color: '#fff',
                    border: 0,
                    borderRadius: 10,
                    padding: '10px 20px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 13
                  }}
                  title="Post announcement"
                >
                  Post
                </button>
              </div>
            </div>

            {/* Feed items */}
            {posts.map(p => (
              <PostCard
                key={p.id}
                post={p}
                onOpen={() => {
                  if (p.type === 'assignment') {
                    // นำทางไปหน้า AssignmentDetail (card สีขาว) แทน StudentAssignmentDetail
                    navigate(`/assignment/${p.assignmentId || p.id || 'matrix'}`)
                  } else if (p.type === 'material') {
                    // สำหรับ materials ใช้หน้าเดิม
                    navigate(`/material/${p.materialId || p.id}`)
                  }
                }}
              />
            ))}
          </section>
        </div>
      </main>

      {/* Modal: Create Meet (เลือกวัน/เวลา + Cancel) */}
      {showMeet && (
        <div className="th-modal-backdrop" onClick={() => setShowMeet(false)}>
          <form className="th-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateMeet}>
            <div className="th-modal-title">Create Meet</div>
            <div className="th-modal-body" style={{ display: 'grid', gap: 10 }}>
              <input
                className="th-input"
                type="text"
                placeholder="Title"
                value={meetForm.topic}
                onChange={(e)=>setMeetForm(v=>({...v, topic:e.target.value}))}
              />
              <input
                className="th-input"
                type="date"
                onChange={(e)=>setMeetForm(v=>({...v, time: (v.time?.split(' ')?.[1] ? `${e.target.value} ${v.time.split(' ')[1]}` : e.target.value)}))}
              />
              <input
                className="th-input"
                type="time"
                onChange={(e)=>setMeetForm(v=>({...v, time: (v.time?.split(' ')?.[0] ? `${v.time.split(' ')[0]} ${e.target.value}` : e.target.value)}))}
              />
            </div>
            <div className="th-modal-actions" style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <SoftBtn title="Cancel" onClick={()=>setShowMeet(false)} type="button">Cancel</SoftBtn>
              <PrimaryBtn type="submit" title="Create">Create</PrimaryBtn>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Create Assignment / Material — เรียบ สะอาด ไม่มีไอคอน + อัพโหลดไฟล์/ลิงก์ */}
      {showCreate && (
        <div className="th-modal-backdrop" onClick={() => setShowCreate(false)}>
          <form className="th-modal" style={{ width: 1100, padding: 22 }} onClick={(e) => e.stopPropagation()} onSubmit={submitCreate}>
            <div className="th-modal-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>Create</div>
              <div style={{ display: 'grid', gridAutoFlow: 'column', gap: 8 }}>
                <SoftBtn title="Assignment" onClick={() => setCreateType('assignment')} type="button">
                  {createType === 'assignment' ? '✓ Assignment' : 'Assignment'}
                </SoftBtn>
                <SoftBtn title="Material" onClick={() => setCreateType('material')} type="button">
                  {createType === 'material' ? '✓ Material' : 'Material'}
                </SoftBtn>
              </div>
            </div>

            {createType === 'assignment' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 22 }}>
                {/* LEFT */}
                <div className="th-card" style={{ padding: 16, borderRadius: 18, minWidth: 720, marginLeft: 6 }}>
                  <input
                    className="th-input"
                    placeholder="Name Assignment"
                    value={assignForm.name}
                    onChange={(e)=>setAssignForm(v=>({...v, name:e.target.value}))}
                    style={{ marginBottom: 50 }}
                  />
                  <textarea
                    className="th-input"
                    placeholder="Write assignment details..."
                    value={assignForm.detail}
                    onChange={(e)=>setAssignForm(v=>({...v, detail:e.target.value}))}
                    rows={10}
                    style={{ resize: 'vertical' }}
                  />

                  <div style={{ display:'grid', gap:10, marginTop:14 }}>
                    <input
                      className="th-input"
                      type="url"
                      placeholder="YouTube link (optional)"
                      value={assignForm.youtubeUrl}
                      onChange={(e)=>setAssignForm(v=>({...v, youtubeUrl:e.target.value}))}
                    />
                    <input
                      className="th-input"
                      type="url"
                      placeholder="Other link (optional)"
                      value={assignForm.otherLink}
                      onChange={(e)=>setAssignForm(v=>({...v, otherLink:e.target.value}))}
                    />
                    <input
                      className="th-input"
                      type="file"
                      multiple
                      accept="video/*,image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                      onChange={(e)=>setAssignForm(v=>({...v, files:e.target.files}))}
                    />
                  </div>
                </div>

                {/* RIGHT */}
                <div className="th-card" style={{ padding: 16, borderRadius: 18 }}>
                  <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>Due date</div>
                  <input className="th-input" type="date" value={assignForm.dueDate} onChange={(e)=>setAssignForm(v=>({...v, dueDate:e.target.value}))} />

                  <div style={{ fontSize: 12, color: '#6b7280', margin: '12px 0 6px' }}>Due time</div>
                  <input className="th-input" type="time" value={assignForm.dueTime} onChange={(e)=>setAssignForm(v=>({...v, dueTime:e.target.value}))} />

                  <div style={{ fontSize: 12, color: '#6b7280', margin: '12px 0 6px' }}>Grading</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                    <input className="th-input" placeholder="Add point" value={assignForm.point} onChange={(e)=>setAssignForm(v=>({...v, point:e.target.value}))} />
                    <div style={{ display:'grid', placeItems:'center', fontSize:12, color:'#6b7280' }}>points</div>
                  </div>

                  <div style={{ marginTop: 10, fontSize: 13 }}>1 point = </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                    <input className="th-input" placeholder="Add coin" value={assignForm.coin} onChange={(e)=>setAssignForm(v=>({...v, coin:e.target.value}))} />
                    <div style={{ display:'grid', placeItems:'center' }}>🪙</div>
                  </div>

                  <div style={{ display:'flex', justifyContent:'flex-end', marginTop:16 }}>
                    <PrimaryBtn type="submit" title="Assign">Assign</PrimaryBtn>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 22 }}>
                {/* LEFT */}
                <div className="th-card" style={{ padding: 16, borderRadius: 18, minWidth: 720, marginLeft: 6 }}>
                  <input
                    className="th-input"
                    placeholder="Name Material"
                    value={materialForm.name}
                    onChange={(e)=>setMaterialForm(v=>({...v, name:e.target.value}))}
                    style={{ marginBottom: 12 }}
                  />
                  <textarea
                    className="th-input"
                    placeholder="Write assignment details..."
                    value={materialForm.detail}
                    onChange={(e)=>setMaterialForm(v=>({...v, detail:e.target.value}))}
                    rows={10}
                    style={{ resize: 'vertical' }}
                  />

                  <div style={{ display:'grid', gap:10, marginTop:14 }}>
                    <input
                      className="th-input"
                      type="url"
                      placeholder="YouTube link (optional)"
                      value={materialForm.youtubeUrl}
                      onChange={(e)=>setMaterialForm(v=>({...v, youtubeUrl:e.target.value}))}
                    />
                    <input
                      className="th-input"
                      type="url"
                      placeholder="Other link (optional)"
                      value={materialForm.otherLink}
                      onChange={(e)=>setMaterialForm(v=>({...v, otherLink:e.target.value}))}
                    />
                    <input
                      className="th-input"
                      type="file"
                      multiple
                      accept="video/*,image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                      onChange={(e)=>setMaterialForm(v=>({...v, files:e.target.files}))}
                    />
                  </div>
                </div>

                {/* RIGHT */}
                <div className="th-card" style={{ padding: 16, borderRadius: 18 }}>
                  <div style={{ display:'flex', justifyContent:'flex-end', marginTop:16 }}>
                    <PrimaryBtn type="submit" title="Post">Post</PrimaryBtn>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  )
}
