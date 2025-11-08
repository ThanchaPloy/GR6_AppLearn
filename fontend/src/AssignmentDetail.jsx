import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import './teacher-home.css'
import StudentSidebar from './StudentSidebar'
import UserProfile from './UserProfile'
import apiFetch from './api'

export default function AssignmentDetail() {
  const navigate = useNavigate()
  const { assignmentId } = useParams()

  const IconBtn = ({ title, onClick, children }) => (
    <button className="th-iconbtn" title={title} aria-label={title} onClick={onClick}>
      {children ?? <span className="th-icon-placeholder">◎</span>}
    </button>
  )

  // ====== ข้อมูล Assignment จาก localStorage/API ======
  const [assignmentData, setAssignmentData] = useState(null)
  const [teacherData, setTeacherData] = useState(null)
  const [submissionData, setSubmissionData] = useState(null)
  const [loading, setLoading] = useState(true)
  
  // ====== สำหรับเก็บไฟล์ที่กำลังจะส่ง (ยังไม่ submit) ======
  const [pendingFiles, setPendingFiles] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const loadAssignmentData = async () => {
      try {
        setLoading(true)
        console.log('Loading assignment ID:', assignmentId)
        console.log('Current URL params:', window.location.pathname)

        // Debug: ตรวจสอบข้อมูลใน localStorage ทั้งหมด
        console.log('=== DEBUG: Checking localStorage ===')
        const assignments = localStorage.getItem('assignments')
        if (assignments) {
          try {
            const assignmentsData = JSON.parse(assignments)
            console.log('All assignments in localStorage:', assignmentsData)
            console.log('Available IDs:', assignmentsData.map(a => a.id))
            console.log('Looking for ID:', assignmentId)
          } catch (e) {
            console.log('Error parsing assignments:', e)
          }
        } else {
          console.log('No assignments key in localStorage')
        }
        console.log('=== END DEBUG ===')

        // Try backend API first
        try {
          console.log('Fetching assignment from backend API:', assignmentId)
          const response = await apiFetch(`/assignments/${assignmentId}`)
          
          if (response.ok) {
            const result = await response.json()
            console.log('Backend API response:', result)
            
            if (result.success && result.assignment) {
              const data = result.assignment
              
              setAssignmentData({
                id: data.id,
                title: data.title,
                description: data.description,
                points: data.points,
                dueDate: data.due_date,
                dueTime: data.due_time || '23:59',
                createdAt: data.created,
                teacherId: data.expand?.author?.id || data.author,
                authorName: data.expand?.author?.name || 'Teacher',
                classId: data.class,
                className: data.expand?.class?.name || '',
                attachments: data.attachments || [],
                status: data.status
              })

              setTeacherData({
                id: data.expand?.author?.id || data.author,
                displayName: data.expand?.author?.name || 'Teacher',
                role: 'teacher'
              })

              // Load submission data for this student
              try {
                const submissionResponse = await apiFetch(`/submissions/assignment/${assignmentId}/my`)
                if (submissionResponse.ok) {
                  const submissionResult = await submissionResponse.json()
                  console.log('Submission data loaded:', submissionResult)
                  if (submissionResult.success && submissionResult.submission) {
                    const submission = submissionResult.submission
                    setSubmissionData({
                      id: submission.id,
                      submittedAt: submission.created || submission.submitted_at,
                      files: submission.attachments || [],
                      grade: submission.grade,
                      feedback: submission.feedback,
                      status: submission.status || 'submitted'
                    })
                  }
                }
              } catch (subError) {
                console.log('No submission found or error loading submission:', subError)
              }

              setLoading(false)
              return
            }
          }
        } catch (error) {
          console.log('Backend API error:', error)
        }

        // Fallback: localStorage 'assignments' key
        const assignmentsData = localStorage.getItem('assignments')
        if (assignmentsData) {
          try {
            const assignments = JSON.parse(assignmentsData)
            const assignment = assignments.find(a => a.id === assignmentId)
            if (assignment) {
              console.log('Found assignment in localStorage:', assignment)
              setAssignmentData({
                id: assignment.id,
                title: assignment.title,
                description: assignment.description,
                points: assignment.points,
                dueDate: assignment.due_date,
                dueTime: assignment.due_time || '23:59',
                createdAt: assignment.created,
                teacherId: assignment.teacher,
                authorName: assignment.author,
                classId: assignment.class,
                files: assignment.files || []
              })
              setTeacherData({
                id: assignment.teacher,
                displayName: assignment.author,
                role: 'teacher'
              })
              setLoading(false)
              return
            } else {
              console.log('Assignment not found in localStorage. Available assignments:', assignments.map(a => ({ id: a.id, title: a.title })))
            }
          } catch (e) {
            console.log('Error parsing assignments from localStorage', e)
          }
        }

        // If still not found, set assignmentData to null (handled by UI)
        console.log('No assignment found anywhere')
        setAssignmentData(null)
        setTeacherData(null)
        setSubmissionData(null)

      } catch (error) {
        console.error('Error loading assignment:', error)
        setAssignmentData(null)
        setTeacherData(null)
        setSubmissionData(null)
      } finally {
        setLoading(false)
      }
    }

    if (assignmentId) loadAssignmentData()
  }, [assignmentId])

  // ====== คอมเมนต์ ======
  const [comments, setComments] = useState([])
  const [commentInput, setCommentInput] = useState('')
  const [loadingComments, setLoadingComments] = useState(false)
  const [submittingComment, setSubmittingComment] = useState(false)

  // โหลดคอมเมนต์จาก backend API และ PocketBase
  const loadComments = async () => {
    try {
      setLoadingComments(true)
      console.log('=== DEBUG: Loading comments ===')
      console.log('Assignment ID:', assignmentId)
      
      // ใช้ backend API ผ่าน apiFetch
      try {
        console.log('Fetching comments from backend API for assignment:', assignmentId)
        
        const backendResponse = await apiFetch(`/comments/assignment/${assignmentId}`)
        
        console.log('Backend response status:', backendResponse.status)
        
        if (backendResponse.ok) {
          const backendData = await backendResponse.json()
          console.log('Raw backend response:', backendData)
          
          const backendComments = backendData.comments || backendData || []
          const formattedBackendComments = backendComments.map(comment => ({
            id: comment.id,
            text: comment.content,
            author: comment.expand?.author?.name || comment.authorName || comment.author,
            authorId: comment.expand?.author?.id || comment.authorId,
            createdAt: comment.created || comment.createdAt,
            assignmentId: comment.assignment || comment.assignmentId
          }))
          
          console.log('✅ Loaded comments from backend API:', formattedBackendComments)
          setComments(formattedBackendComments)
          setLoadingComments(false)
          return
        } else {
          console.log('❌ Backend API failed:', backendResponse.status)
        }
      } catch (error) {
        console.log('❌ Backend API error:', error)
      }
      
      // ถ้า backend ไม่ทำงาน ลอง PocketBase (แต่อาจจะ 403)
      try {
        const pbUrl = `http://localhost:8090/api/collections/comments/records?filter=(assignment='${assignmentId}')&expand=author&sort=-created`
        console.log('Fetching from PocketBase:', pbUrl)
        
        const pbResponse = await fetch(pbUrl)
        console.log('PocketBase response status:', pbResponse.status)
        
        if (pbResponse.ok) {
          const pbData = await pbResponse.json()
          console.log('Raw PocketBase response:', pbData)
          
          const pbComments = pbData.items || []
          const formattedPbComments = pbComments.map(comment => ({
            id: comment.id,
            text: comment.content,
            author: comment.expand?.author?.name || comment.expand?.author?.email || 'Anonymous',
            authorId: comment.author,
            createdAt: comment.created,
            assignmentId: comment.assignment
          }))
          
          console.log('✅ Loaded comments from PocketBase:', formattedPbComments)
          setComments(formattedPbComments)
          setLoadingComments(false)
          return
        } else {
          const errorText = await pbResponse.text()
          console.log('❌ PocketBase failed:', pbResponse.status, errorText)
        }
      } catch (error) {
        console.log('❌ PocketBase error:', error)
      }
      
      // สุดท้าย ลอง localStorage fallback
      console.log('Trying localStorage fallback...')
      try {
        const savedComments = localStorage.getItem('comments')
        console.log('Raw localStorage data:', savedComments)
        
        if (savedComments) {
          const localComments = JSON.parse(savedComments)
          console.log('Parsed localStorage comments:', localComments)
          
          const assignmentComments = localComments.filter(c => 
            c.assignmentId === assignmentId || c.assignmentId === assignmentId.toString()
          )
          console.log('Filtered assignment comments:', assignmentComments)
          
          const formattedLocalComments = assignmentComments.map(comment => ({
            id: comment.id,
            text: comment.content || comment.text,
            author: comment.author || comment.authorName,
            authorId: comment.authorId,
            createdAt: comment.created || comment.createdAt,
            assignmentId: comment.assignmentId,
            saved: comment.saved || true // แสดงว่าเป็นข้อมูลที่บันทึกแล้ว
          }))
          
          console.log('✅ Loaded comments from localStorage:', formattedLocalComments)
          setComments(formattedLocalComments)
        } else {
          console.log('No comments found in localStorage')
          setComments([])
        }
      } catch (e) {
        console.log('❌ Error parsing localStorage comments:', e)
        setComments([])
      }
      
      console.log('=== END DEBUG ===')
    } catch (error) {
      console.log('❌ Unexpected error loading comments:', error)
      setComments([])
    } finally {
      setLoadingComments(false)
    }
  }

  // โหลดคอมเมนต์และ submissions เมื่อ assignmentId เปลี่ยน
  useEffect(() => {
    if (assignmentId) {
      loadComments()
      loadSubmissions()
    }
  }, [assignmentId])

  // ฟังก์ชันโหลด submissions
  const loadSubmissions = async () => {
    try {
      const studentId = localStorage.getItem('currentUserId') || 'student-001'
      console.log('Loading submissions for assignment:', assignmentId, 'student:', studentId)
      
      const response = await apiFetch(`/submissions/assignment/${assignmentId}`)
      
      if (response.ok) {
        const data = await response.json()
        console.log('Submissions data:', data)
        
        if (data.success && data.items && data.items.length > 0) {
          // หา submission ของ student คนนี้
          const mySubmission = data.items.find(s => s.student === studentId)
          
          if (mySubmission) {
            setSubmissionData({
              files: mySubmission.file ? [{
                name: mySubmission.file,
                type: 'file',
                id: mySubmission.id
              }] : [],
              status: 'submitted',
              submittedAt: mySubmission.created
            })
            console.log('✅ Found my submission:', mySubmission)
          }
        }
      }
    } catch (error) {
      console.error('Error loading submissions:', error)
    }
  }

  const submitComment = async () => {
    const text = commentInput.trim()
    if (!text || submittingComment) return

    try {
      setSubmittingComment(true)
      
      // ดึง user ID จาก localStorage หรือ session
      const currentUserId = localStorage.getItem('currentUserId') || localStorage.getItem('userId') || 'student-001'
      const currentUserName = localStorage.getItem('currentUserName') || localStorage.getItem('userName') || 'Current User'
      
      console.log('=== DEBUG: Submitting comment ===')
      console.log('Comment text:', text)
      console.log('Assignment ID:', assignmentId)
      
      // เรียก backend API เพื่อบันทึกคอมเมนต์
      // Backend จะดึง author จาก token เอง ไม่ต้องส่งมา
      try {
        const response = await apiFetch('/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assignment: assignmentId,
            content: text
          })
        })

        if (response.ok) {
          const data = await response.json()
          console.log('✅ Comment saved to backend:', data)
          
          // โหลดคอมเมนต์ใหม่จาก backend
          await loadComments()
          setCommentInput('')
        } else {
          console.error('❌ Failed to save comment:', response.status)
          alert('Failed to post comment')
        }
      } catch (error) {
        console.error('❌ Error calling backend API:', error)
        alert('Error posting comment: ' + error.message)
      }

      console.log('=== END DEBUG ===')

    } catch (error) {
      console.error('❌ Unexpected error submitting comment:', error)
    } finally {
      setSubmittingComment(false)
    }
  }

  const deleteComment = async (commentId) => {
    try {
      console.log('Deleting comment:', commentId)
      
      // ลบผ่าน backend API
      const response = await apiFetch(`/comments/${commentId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        console.log('✅ Comment deleted successfully')
        // ลบจาก UI
        setComments(prev => prev.filter(c => c.id !== commentId))
      } else {
        console.error('❌ Failed to delete comment')
        alert('Failed to delete comment')
      }
    } catch (error) {
      console.error('❌ Error deleting comment:', error)
      alert('Error deleting comment: ' + error.message)
    }
  }

  // ====== การส่งงาน ======
  // ฟังก์ชันเพิ่มไฟล์ลงในรายการรอส่ง (ยังไม่อัปโหลด)
  const handleFilesSelected = (files) => {
    const newFiles = Array.from(files).map(file => ({
      file: file,
      name: file.name,
      size: file.size,
      type: file.type,
      id: `temp-${Date.now()}-${Math.random()}`
    }))
    
    setPendingFiles(prev => [...prev, ...newFiles])
    console.log('Added files to pending list:', newFiles)
  }
  
  // ฟังก์ชันลบไฟล์จากรายการรอส่ง
  const removePendingFile = (fileId) => {
    setPendingFiles(prev => prev.filter(f => f.id !== fileId))
  }
  
  // ฟังก์ชัน Submit ไฟล์ทั้งหมด
  const handleSubmitWork = async () => {
    if (pendingFiles.length === 0) {
      alert('Please select files before submitting')
      return
    }
    
    try {
      setIsSubmitting(true)
      const studentId = localStorage.getItem('currentUserId') || 'student-001'
      
      console.log('Submitting files:', pendingFiles)
      
      // อัปโหลดไฟล์ทีละไฟล์
      const uploadedFiles = []
      for (let fileObj of pendingFiles) {
        const formData = new FormData()
        formData.append('file', fileObj.file)
        
        // ส่งไปยัง backend API
        const response = await apiFetch(`/submissions/${assignmentId}`, {
          method: 'POST',
          body: formData
        })
        
        if (response.ok) {
          const result = await response.json()
          console.log('✅ File uploaded successfully:', result)
          uploadedFiles.push(result.submission)
        } else {
          console.error('❌ Failed to upload file:', fileObj.name)
        }
      }
      
      if (uploadedFiles.length > 0) {
        // อัปเดต UI ด้วยไฟล์ที่อัปโหลดสำเร็จ
        setSubmissionData({
          files: uploadedFiles.map(sub => ({
            name: sub.file,
            type: 'file',
            id: sub.id
          })),
          status: 'submitted',
          submittedAt: uploadedFiles[0].created
        })
        
        // ล้างรายการรอส่ง
        setPendingFiles([])
        alert(`Successfully submitted ${uploadedFiles.length} file(s)!`)
      } else {
        alert('Failed to upload files')
      }
    } catch (error) {
      console.error('❌ Error submitting files:', error)
      alert('Error submitting work: ' + error.message)
    } finally {
      setIsSubmitting(false)
    }
  }
  
  // ฟังก์ชันเก่า (เก็บไว้เผื่อใช้ในอนาคต)
  const handleFileUpload = async (files) => {
    try {
      const studentId = localStorage.getItem('currentUserId') || 'student-001'
      
      console.log('Uploading files:', files)
      
      // อัปโหลดไฟล์ทีละไฟล์
      const uploadedFiles = []
      for (let file of files) {
        const formData = new FormData()
        formData.append('file', file)
        
        // ส่งไปยัง backend API
        const response = await apiFetch(`/submissions/${assignmentId}`, {
          method: 'POST',
          body: formData
        })
        
        if (response.ok) {
          const result = await response.json()
          console.log('✅ File uploaded successfully:', result)
          uploadedFiles.push(result.submission)
        } else {
          console.error('❌ Failed to upload file:', file.name)
        }
      }
      
      if (uploadedFiles.length > 0) {
        // อัปเดต UI ด้วยไฟล์ที่อัปโหลดสำเร็จ
        setSubmissionData({
          files: uploadedFiles.map(sub => ({
            name: sub.file,
            type: 'file',
            id: sub.id
          })),
          status: 'submitted',
          submittedAt: uploadedFiles[0].created
        })
        alert(`Uploaded ${uploadedFiles.length} file(s) successfully!`)
      } else {
        alert('Failed to upload files')
      }
    } catch (error) {
      console.error('❌ Error uploading files:', error)
      alert('Error uploading files: ' + error.message)
    }
  }

  // ฟังก์ชันทดสอบการเชื่อมต่อ PocketBase
  const testPocketBaseConnection = async () => {
    try {
      console.log('=== Testing PocketBase Connection ===')
      
      // ทดสอบการเชื่อมต่อพื้นฐาน
      const healthResponse = await fetch('http://localhost:8090/api/health')
      console.log('Health check status:', healthResponse.status)
      
      // ทดสอบดึงข้อมูล collections
      const collectionsResponse = await fetch('http://localhost:8090/api/collections')
      console.log('Collections check status:', collectionsResponse.status)
      
      if (collectionsResponse.ok) {
        const collections = await collectionsResponse.json()
        console.log('Available collections:', collections)
        
        // ค้นหา comments collection
        const commentsCollection = collections.find(c => c.name === 'comments')
        if (commentsCollection) {
          console.log('✅ Comments collection found:', commentsCollection)
        } else {
          console.log('❌ Comments collection not found!')
        }
      }
      
      // ทดสอบสร้างคอมเมนต์ทดสอบ
      const testComment = {
        content: 'Test comment from frontend',
        assignment: assignmentId,
        author: 'test-user-id',
        created: new Date().toISOString()
      }
      
      console.log('Testing comment creation with payload:', testComment)
      
      const testResponse = await fetch('http://localhost:8090/api/collections/comments/records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testComment)
      })
      
      console.log('Test comment creation status:', testResponse.status)
      
      if (testResponse.ok) {
        const result = await testResponse.json()
        console.log('✅ Test comment created successfully:', result)
      } else {
        const error = await testResponse.text()
        console.log('❌ Test comment creation failed:', error)
      }
      
      console.log('=== End Test ===')
      
    } catch (error) {
      console.error('❌ PocketBase connection test failed:', error)
    }
  }

  // ====== เมนูแก้ไขโพสต์ ======
  const [openPostMenu, setOpenPostMenu] = useState(false)
  const [showEditPost, setShowEditPost] = useState(false)
  const [editDraft, setEditDraft] = useState({ title: '', desc: '' })

  const openEdit = () => {
    setOpenPostMenu(false)
    setEditDraft({ 
      title: assignmentData?.title || '', 
      desc: assignmentData?.description || '' 
    })
    setShowEditPost(true)
  }

  const saveEdit = (e) => {
    e?.preventDefault?.()
    // TODO: บันทึกการแก้ไขไปยัง API
    if (assignmentData) {
      setAssignmentData(prev => ({
        ...prev,
        title: editDraft.title.trim() || prev.title,
        description: editDraft.desc.trim() || prev.description
      }))
    }
    setShowEditPost(false)
  }

  // แสดง loading
  if (loading) {
    return (
      <div className="th-root">
        <StudentSidebar />
        <main className="th-main th-main-rel">
          <div className="th-topbar" style={{ justifyContent: 'flex-end' }}>
            <UserProfile />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
            <div>Loading assignment...</div>
          </div>
        </main>
      </div>
    )
  }

  // ถ้าไม่พบข้อมูล
  if (!assignmentData) {
    return (
      <div className="th-root">
        <StudentSidebar />
        <main className="th-main th-main-rel">
          <div className="th-topbar" style={{ justifyContent: 'flex-end' }}>
            <UserProfile />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
            <div>Assignment not found</div>
          </div>
        </main>
      </div>
    )
  }

  // จัดรูปแบบวันที่
  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-GB', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric' 
    })
  }

  const formatDateTime = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-GB', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="th-root">
      {/* Student sidebar */}
      <StudentSidebar />

      {/* ===== Main ===== */}
      <main className="th-main th-main-rel">
        {/* Topbar: โปรไฟล์ + logout */}
        <div className="th-topbar" style={{ justifyContent: 'flex-end' }}>
          <UserProfile />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 18, margin: '6px 0 12px' }}>
          {['Classroom', 'Assignments', 'Members', 'Grades', 'Dashboard'].map((label, i) => (
            <button
              key={label}
              style={{
                background: 'transparent',
                border: 0,
                padding: '8px 4px',
                fontWeight: 600,
                color: i === 0 ? '#1f2937' : '#2c3e50',
                borderBottom: `3px solid ${i === 0 ? '#ffffff' : 'transparent'}`,
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ===== Main Content Layout ===== */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: '2fr 1fr', 
          gap: 32, 
          width: '100%',
          maxWidth: 1400,
          margin: '0 auto',
          padding: '0 20px'
        }}>
          {/* ===== การ์ดโพสต์ (สีขาว) - ด้านซ้าย ===== */}
          <section
            className="th-card"
            style={{
              width: '100%',
              padding: 0,
              borderRadius: 20,
              minHeight: 200,
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              alignItems: 'stretch',
              overflow: 'hidden',
              background: '#ffffff',
              border: '1px solid #e5e7eb',
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
            }}
          >
          {/* กล่องคอนเทนต์ด้านซ้าย */}
          <div style={{
            width: '100%',
            minHeight: '100%',
            display: 'grid',
            gridAutoRows: 'auto',
            gap: 20,
            padding: 24,
            boxSizing: 'border-box',
            alignItems: 'start'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: '#E9F0FF', display: 'grid', placeItems: 'center', fontSize: 16 }}>📄</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 18, marginBottom: 4 }}>
                  {assignmentData.title}
                </div>
                <div style={{ fontSize: 13, color: '#6b7c93', marginBottom: 2 }}>
                  {assignmentData.authorName || teacherData?.displayName || 'Unknown Teacher'} · {formatDateTime(assignmentData.createdAt)}
                </div>
                <div style={{ fontSize: 13, color: '#2563EB', fontWeight: '600' }}>
                  {assignmentData.points} points
                </div>
              </div>
            </div>

            <div style={{ height: 2, background: 'linear-gradient(90deg, #e5e7eb 0%, rgba(229,231,235,0.3) 100%)', borderRadius: 1 }} />

            {/* Attachments - แสดงเฉพาะเมื่อมีไฟล์ */}
            {assignmentData.files && assignmentData.files.length > 0 && (
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                {assignmentData.files.filter(f => f.type === 'pdf').map((f, i) => (
                  <div key={`pdf-${i}`} className="th-card" style={{ 
                    width: 220, 
                    height: 88, 
                    borderRadius: 14, 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    background: '#f8fbff',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer'
                  }}>
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        height: 64,
                        margin: 12,
                        borderRadius: 12,
                        background: '#fff',
                        display: 'grid',
                        alignContent: 'center',
                        paddingLeft: 10,
                        gap: 2,
                        textDecoration: 'none',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                      }}
                      onMouseEnter={(e) => e.currentTarget.parentElement.style.transform = 'translateY(-2px)'}
                      onMouseLeave={(e) => e.currentTarget.parentElement.style.transform = 'translateY(0)'}
                    >
                      <div style={{ fontSize: 12, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {f.name}
                      </div>
                      <div style={{ fontSize: 11, color: '#7A8BA6' }}>PDF</div>
                    </a>
                  </div>
                ))}

                {assignmentData.files.filter(f => f.type === 'video').map((f, i) => (
                  <div key={`video-${i}`} className="th-card" style={{ 
                    width: 280, 
                    height: 88, 
                    borderRadius: 14, 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    background: '#f8fbff',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer'
                  }}>
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        height: 64,
                        margin: 12,
                        borderRadius: 12,
                        background: '#fff',
                        display: 'grid',
                        gridTemplateColumns: '96px 1fr',
                        gap: 8,
                        alignItems: 'center',
                        textDecoration: 'none',
                        paddingRight: 10,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                      }}
                      onMouseEnter={(e) => e.currentTarget.parentElement.style.transform = 'translateY(-2px)'}
                      onMouseLeave={(e) => e.currentTarget.parentElement.style.transform = 'translateY(0)'}
                    >
                      <div style={{ width: 96, height: 52, borderRadius: 8, background: '#e8eefc', display: 'grid', placeItems: 'center', fontSize: 12 }}>YouTube</div>
                      <div>
                        <div style={{ fontSize: 12, color: '#111827' }}>{f.name}</div>
                        <div style={{ fontSize: 11, color: '#7A8BA6' }}>Video</div>
                      </div>
                    </a>
                  </div>
                ))}
              </div>
            )}

            {/* Description */}
            <div style={{ color: '#374151', fontSize: 15, lineHeight: 1.6, wordBreak: 'break-word' }}>
              <span style={{ color: '#111827', fontWeight: 700, fontSize: 16, display: 'block', marginBottom: 8 }}>Description</span>
              <span>{assignmentData.description}</span>
            </div>
          </div>

          {/* ฝั่งขวา: due + เมนู ⋯ */}
          <div style={{
            width: 220,
            borderLeft: '1px solid rgba(0,0,0,.06)',
            display: 'grid',
            gridTemplateRows: 'auto 1fr',
            alignContent: 'start'
          }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', position: 'relative' }}>
              <button
                title="more"
                onClick={() => setOpenPostMenu(v => !v)}
                style={{ border: 0, background: 'transparent', fontSize: 18, cursor: 'pointer', margin: 10 }}
              >⋯</button>

              {openPostMenu && (
                <>
                  <div
                    onClick={() => setOpenPostMenu(false)}
                    style={{ position: 'fixed', inset: 0, background: 'transparent' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 40, right: 10,
                      background: '#fff',
                      borderRadius: 12,
                      boxShadow: '0 12px 28px rgba(0,0,0,.15)',
                      overflow: 'hidden',
                      zIndex: 5
                    }}
                  >
                    <button
                      onClick={openEdit}
                      style={{ display: 'block', padding: '10px 14px', width: 160, background: 'transparent', border: 0, textAlign: 'left', cursor: 'pointer' }}
                    >Edit post</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

          {/* ===== ช่องส่งงาน - ด้านขวา ===== */}
          <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
            {/* Your work card */}
            <section className="th-card" style={{ 
              width: '60%',
              borderRadius: 20, 
              padding: 24,
              background: '#fff',
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
              border: '1px solid #e5e7eb'
            }}>
              <div style={{ 
                fontSize: 18, 
                fontWeight: '700', 
                color: '#111827', 
                marginBottom: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span>Your work</span>
                <span style={{ 
                  fontSize: 13, 
                  color: submissionData ? '#22C55E' : '#EF4444', 
                  fontWeight: '500',
                  background: submissionData ? '#DCFCE7' : '#FEF2F2',
                  padding: '4px 20px',
                  borderRadius: 6
                }}>
                  {submissionData ? 'Submitted' : 'Not submitted'}
                </span>
              </div>
              
              {/* แสดงไฟล์ที่ส่งแล้ว หรือปุ่มอัปโหลด */}
              {submissionData && submissionData.files?.length > 0 ? (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 14, fontWeight: '600', color: '#059669', marginBottom: 12 }}>
                    ✓ Submitted ({submissionData.files.length} file{submissionData.files.length > 1 ? 's' : ''})
                  </div>
                  {submissionData.files.map((file, index) => (
                    <div key={index} style={{
                      padding: '12px 16px',
                      border: '1px solid #E5E7EB',
                      borderRadius: 8,
                      marginBottom: 8,
                      background: '#F9FAFB',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <span style={{ fontSize: 14, color: '#374151', fontWeight: '500' }}>📄 {file.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* แสดงไฟล์ที่กำลังจะส่ง (pending) */}
                  {pendingFiles.length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 14, fontWeight: '600', color: '#6B7280', marginBottom: 8 }}>
                        Selected file{pendingFiles.length > 1 ? 's' : ''} ({pendingFiles.length})
                      </div>
                      {pendingFiles.map((fileObj) => (
                        <div key={fileObj.id} style={{
                          padding: '10px 12px',
                          border: '1px solid #E5E7EB',
                          borderRadius: 8,
                          marginBottom: 6,
                          background: '#FFFBEB',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, color: '#374151', fontWeight: '500' }}>
                              📎 {fileObj.name}
                            </div>
                            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
                              {(fileObj.size / 1024).toFixed(1)} KB
                            </div>
                          </div>
                          <button
                            onClick={() => removePendingFile(fileObj.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#EF4444',
                              cursor: 'pointer',
                              fontSize: 20,
                              padding: '4px 8px'
                            }}
                            title="Remove file"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* ปุ่มเพิ่มไฟล์ */}
                  <input 
                    type="file" 
                    multiple 
                    style={{ display: 'none' }} 
                    id="fileUpload"
                    onChange={(e) => {
                      if (e.target.files.length > 0) {
                        handleFilesSelected(e.target.files)
                        e.target.value = '' // รีเซ็ต input เพื่อให้เลือกไฟล์เดิมได้อีก
                      }
                    }}
                  />
                  <label 
                    htmlFor="fileUpload"
                    style={{
                      width: '100%',
                      padding: '18px 6px',
                      border: '2px dashed #D1D5DB',
                      borderRadius: 12,
                      background: '#F8FAFC',
                      color: '#64748B',
                      fontSize: 15,
                      cursor: 'pointer',
                      marginBottom: 16,
                      transition: 'all 0.2s ease',
                      fontWeight: '500',
                      display: 'block',
                      textAlign: 'center'
                    }}
                  >
                    + Add file
                  </label>
                </>
              )}
              
              {/* ปุ่ม Submit */}
              <button 
                onClick={handleSubmitWork}
                disabled={submissionData || pendingFiles.length === 0 || isSubmitting}
                style={{
                  width: '100%',
                  padding: '12px 20px',
                  border: 'none',
                  borderRadius: 10,
                  background: submissionData || pendingFiles.length === 0 ? '#6B7280' : '#22C55E',
                  color: '#fff',
                  fontSize: 15,
                  cursor: submissionData || pendingFiles.length === 0 || isSubmitting ? 'not-allowed' : 'pointer',
                  fontWeight: '600',
                  boxShadow: submissionData ? 'none' : '0 2px 8px rgba(34,197,94,0.3)',
                  opacity: submissionData || pendingFiles.length === 0 ? 0.6 : 1,
                  transition: 'all 0.2s ease'
                }}
              >
                {isSubmitting ? 'Submitting...' : submissionData ? 'Submitted' : `Submit${pendingFiles.length > 0 ? ` (${pendingFiles.length})` : ''}`}
              </button>
            </section>

            {/* Due date info */}
            <div style={{ 
              fontSize: 14, 
              color: '#6B7280', 
              textAlign: 'center',
              padding: '12px 0px',
              background: '#F8FAFC',
              borderRadius: 20,
              border: '1px solid #E5E7EB',
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
            }}>
              <div style={{ fontWeight: '600', color: '#374151', marginBottom: 4, fontSize: 14 }}>Due Date</div>
              <div style={{ fontWeight: '700', color: '#111827', fontSize: 15 }}>
                {formatDate(assignmentData.dueDate)} {assignmentData.dueTime}
              </div>
            </div>
          </div>
        </div>

        {/* ===== คอมเมนต์ ===== */}
        <section className="th-card th-card--fluid" style={{ 
          marginTop: 32, 
          borderRadius: 20, 
          padding: 0,
          background: '#fff',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
          border: '1px solid #e5e7eb',
          maxWidth: 700,
          margin: '32px auto 0',
          width: '50%'
        }}>
          <div style={{ 
            padding: '20px 24px', 
            fontWeight: 700, 
            color: '#111827', 
            borderBottom: '2px solid #F1F5F9', 
            fontSize: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>Class comments</span>
            <button
              onClick={testPocketBaseConnection}
              style={{
                padding: '2px 8px',
                fontSize: 12,
                background: '#3B82F6',
                color: '#fff',
                border: 'none',
                borderRadius: 4,
                cursor: 'pointer'
              }}
              title="Test PocketBase connection (check console)"
            >
              Test DB
            </button>
          </div>

          {/* ลิสต์คอมเมนต์ */}
          <div style={{ display: 'grid', gap: 16, padding: '20px 24px' }}>
            {loadingComments ? (
              <div style={{ textAlign: 'center', color: '#6b7c93', padding: '20px' }}>
                Loading comments...
              </div>
            ) : comments.length > 0 ? (
              comments.map(c => (
                <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '32px 1fr 24px', gap: 10, alignItems: 'start' }}>
                  <div style={{ width: 28, height: 28, borderRadius: 16, background: '#A3E887', display: 'grid', placeItems: 'center', fontSize: '12px', fontWeight: '600', color: '#fff' }}>
                    {c.author[0]?.toUpperCase() || 'A'}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div style={{ fontSize: 13, color: '#0f172a', fontWeight: 700 }}>{c.author}</div>
                      <div style={{ fontSize: 11, color: '#6b7c93' }}>
                        {c.createdAt ? new Date(c.createdAt).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric', 
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : ''}
                      </div>
                    </div>
                    <div style={{ fontSize: 14, color: '#334155' }}>{c.text}</div>
                  </div>
                  <button
                    title="remove"
                    onClick={() => deleteComment(c.id)}
                    style={{ border: 0, background: 'transparent', color: '#E11D48', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}
                  >ⓧ</button>
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', color: '#6b7c93', padding: '20px', fontSize: 14 }}>
                No comments yet. Be the first to comment!
              </div>
            )}
          </div>

          {/* กล่องพิมพ์คอมเมนต์ */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '40px 1fr 44px',
            alignItems: 'center',
            gap: 12,
            padding: '20px 24px',
            borderTop: '2px solid #F1F5F9',
            background: '#FAFBFC'
          }}>
            <div style={{ width: 36, height: 36, borderRadius: 18, background: '#A3E887', display: 'grid', placeItems: 'center', fontSize: 16 }}>🙂</div>
            <input
              className="th-input"
              placeholder={submittingComment ? "Sending..." : "Write a comment..."}
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !submittingComment) submitComment() }}
              disabled={submittingComment}
              style={{ 
                height: 44, 
                borderRadius: 22, 
                background: submittingComment ? '#f3f4f6' : '#fff', 
                border: '1px solid #E5E7EB', 
                padding: '0 16px',
                fontSize: 14,
                opacity: submittingComment ? 0.7 : 1
              }}
            />
            <button 
              title="send" 
              onClick={submitComment}
              disabled={submittingComment || !commentInput.trim()}
              style={{ 
                width: 40, 
                height: 40, 
                borderRadius: 20, 
                border: 0, 
                background: (submittingComment || !commentInput.trim()) ? '#9CA3AF' : '#111827', 
                color: '#fff', 
                cursor: (submittingComment || !commentInput.trim()) ? 'not-allowed' : 'pointer',
                display: 'grid',
                placeItems: 'center',
                fontSize: 16,
                opacity: (submittingComment || !commentInput.trim()) ? 0.7 : 1
              }}>
              {submittingComment ? '⌛' : '➤'}
            </button>
          </div>
        </section>
      </main>

      {/* ===== Modal แก้ไขโพสต์ ===== */}
      {showEditPost && (
        <div className="th-modal-backdrop" onClick={() => setShowEditPost(false)}>
          <form className="th-modal" onClick={(e)=>e.stopPropagation()} onSubmit={saveEdit}>
            <div className="th-modal-title">Edit Assignment</div>
            <div className="th-modal-body" style={{ display: 'grid', gap: 10 }}>
              <input
                className="th-input"
                type="text"
                placeholder="Assignment Title"
                value={editDraft.title}
                onChange={(e)=>setEditDraft(v=>({...v, title:e.target.value}))}
              />
              <textarea
                className="th-input"
                rows={4}
                placeholder="Assignment Description"
                value={editDraft.desc}
                onChange={(e)=>setEditDraft(v=>({...v, desc:e.target.value}))}
              />
            </div>
            <div className="th-modal-actions">
              <button type="button" className="th-btn-cancel" onClick={()=>setShowEditPost(false)}>cancel</button>
              <button type="submit" className="th-btn-save">save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
