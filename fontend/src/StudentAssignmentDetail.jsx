// StudentAssignmentDetail.jsx - หน้าดูรายละเอียด assignment สำหรับนักเรียน
import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import './teacher-home.css'
import StudentSidebar from './StudentSidebar'
import UserProfile from './UserProfile'

export default function StudentAssignmentDetail() {
  const navigate = useNavigate()
  const { assignmentId } = useParams()

  // ====== Assignment Data ======
  const [assignment, setAssignment] = useState({
    id: assignmentId || 'matrix',
    title: 'Matrix',
    teacher: 'Thanchanok Konsuag',
    date: '3 Oct. 2025, 23:59',
    dueDate: '10 Oct. 2025, 23:59',
    points: 10,
    description: '................................',
    files: [
      { name: 'Matrix.pdf', type: 'PDF' },
      { name: 'Matrix.mp4', type: 'Video' }
    ]
  })

  // ====== Submission State ======
  const [submission, setSubmission] = useState({
    status: 'Not submitted', // 'Not submitted', 'Submitted', 'Late'
    files: [],
    submittedAt: null,
    grade: null,
    feedback: null
  })

  const [selectedFiles, setSelectedFiles] = useState([])
  const [isDragOver, setIsDragOver] = useState(false)

  // ====== Comments ======
  const [comments, setComments] = useState([])
  const [commentInput, setCommentInput] = useState('')

  // ====== File Upload Handlers ======
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files)
    setSelectedFiles(prev => [...prev, ...files])
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    setSelectedFiles(prev => [...prev, ...files])
  }

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const submitWork = async () => {
    if (selectedFiles.length === 0) {
      alert('Please add your work before submitting')
      return
    }

    // TODO: Implement actual submission to backend API
    setSubmission(prev => ({
      ...prev,
      status: 'Submitted',
      files: selectedFiles.map(f => ({ name: f.name, size: f.size })),
      submittedAt: new Date().toISOString()
    }))

    setSelectedFiles([])
    alert('Work submitted successfully!')
  }

  const submitComment = () => {
    const text = commentInput.trim()
    if (!text) return
    
    const newComment = {
      id: Date.now(),
      author: 'You',
      text,
      timestamp: new Date().toISOString()
    }
    
    setComments(prev => [...prev, newComment])
    setCommentInput('')
  }

  // ====== Format File Size ======
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="th-root">
      {/* Student Sidebar */}
      <StudentSidebar />
      
      {/* Main Content */}
      <main className="th-main th-main-rel">
        {/* Topbar */}
        <div className="th-topbar" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <UserProfile />
        </div>

        {/* Assignment Detail Container */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: '1fr 350px', 
          gap: 20, 
          padding: '20px',
          height: 'calc(100vh - 80px)',
          overflow: 'hidden'
        }}>
          
          {/* Left Panel - Assignment Details */}
          <div style={{ 
            background: '#8B7CD8', 
            borderRadius: 16, 
            padding: 24, 
            color: 'white',
            overflowY: 'auto'
          }}>
            {/* Header */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'flex-start',
              marginBottom: 24 
            }}>
              <div>
                <h1 style={{ 
                  fontSize: 24, 
                  fontWeight: 700, 
                  margin: 0, 
                  marginBottom: 8 
                }}>
                  {assignment.title}
                </h1>
                <div style={{ 
                  fontSize: 14, 
                  opacity: 0.9, 
                  marginBottom: 4 
                }}>
                  {assignment.teacher} • {assignment.date}
                </div>
                <div style={{ 
                  fontSize: 14, 
                  fontWeight: 600 
                }}>
                  {assignment.points} points
                </div>
              </div>
              <div style={{ 
                background: 'rgba(255,255,255,0.2)', 
                padding: '8px 16px', 
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 600
              }}>
                Due {assignment.dueDate}
              </div>
            </div>

            {/* Assignment Files */}
            <div style={{ marginBottom: 24 }}>
              <h3 style={{ 
                fontSize: 16, 
                fontWeight: 600, 
                marginBottom: 12 
              }}>
                Assignment Materials
              </h3>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {assignment.files.map((file, index) => (
                  <div
                    key={index}
                    style={{
                      background: 'rgba(255,255,255,0.2)',
                      padding: '12px 16px',
                      borderRadius: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      minWidth: 120,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.3)'}
                    onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
                  >
                    <div style={{ 
                      fontSize: 24, 
                      marginBottom: 8 
                    }}>
                      {file.type === 'PDF' ? '📄' : '🎬'}
                    </div>
                    <div style={{ 
                      fontSize: 12, 
                      fontWeight: 600, 
                      textAlign: 'center' 
                    }}>
                      {file.name}
                    </div>
                    <div style={{ 
                      fontSize: 10, 
                      opacity: 0.8, 
                      marginTop: 4 
                    }}>
                      {file.type}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Description */}
            <div style={{ marginBottom: 24 }}>
              <h3 style={{ 
                fontSize: 16, 
                fontWeight: 600, 
                marginBottom: 12 
              }}>
                Description
              </h3>
              <div style={{ 
                background: 'rgba(255,255,255,0.1)', 
                padding: 16, 
                borderRadius: 12,
                lineHeight: 1.6
              }}>
                {assignment.description}
              </div>
            </div>

            {/* Class Comments */}
            <div>
              <h3 style={{ 
                fontSize: 16, 
                fontWeight: 600, 
                marginBottom: 12 
              }}>
                Class comments
              </h3>
              
              {/* Comment Input */}
              <div style={{ 
                display: 'flex', 
                gap: 12, 
                marginBottom: 16,
                alignItems: 'center'
              }}>
                <div style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18
                }}>
                  👤
                </div>
                <div style={{ flex: 1, display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Write a comment..."
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitComment()}
                    style={{
                      flex: 1,
                      padding: '10px 16px',
                      border: 'none',
                      borderRadius: 20,
                      background: 'rgba(255,255,255,0.9)',
                      color: '#333',
                      fontSize: 14
                    }}
                  />
                  <button
                    onClick={submitComment}
                    style={{
                      background: 'rgba(255,255,255,0.3)',
                      border: 'none',
                      borderRadius: '50%',
                      width: 36,
                      height: 36,
                      color: 'white',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    ➤
                  </button>
                </div>
              </div>

              {/* Comments List */}
              <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                {comments.map(comment => (
                  <div
                    key={comment.id}
                    style={{
                      background: 'rgba(255,255,255,0.1)',
                      padding: 12,
                      borderRadius: 8,
                      marginBottom: 8
                    }}
                  >
                    <div style={{ 
                      fontSize: 12, 
                      fontWeight: 600, 
                      marginBottom: 4 
                    }}>
                      {comment.author}
                    </div>
                    <div style={{ fontSize: 14 }}>
                      {comment.text}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Panel - Submission */}
          <div style={{ 
            background: 'white', 
            borderRadius: 16, 
            padding: 24,
            border: '1px solid #e5e7eb',
            display: 'flex',
            flexDirection: 'column',
            height: 'fit-content'
          }}>
            {/* Submission Status */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: 24
            }}>
              <h2 style={{ 
                fontSize: 18, 
                fontWeight: 700, 
                margin: 0 
              }}>
                Your work
              </h2>
              <div style={{
                color: submission.status === 'Submitted' ? '#10b981' : '#f59e0b',
                fontSize: 14,
                fontWeight: 600,
                background: submission.status === 'Submitted' ? '#ecfdf5' : '#fef3c7',
                padding: '4px 12px',
                borderRadius: 12
              }}>
                {submission.status}
              </div>
            </div>

            {/* File Upload Area */}
            {submission.status === 'Not submitted' && (
              <>
                <div
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  onDragEnter={() => setIsDragOver(true)}
                  onDragLeave={() => setIsDragOver(false)}
                  style={{
                    border: `2px dashed ${isDragOver ? '#8B7CD8' : '#d1d5db'}`,
                    borderRadius: 12,
                    padding: 32,
                    textAlign: 'center',
                    marginBottom: 16,
                    background: isDragOver ? '#f8f7ff' : '#f9fafb',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => document.getElementById('file-input')?.click()}
                >
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📎</div>
                  <div style={{ 
                    fontSize: 16, 
                    color: '#6b7280', 
                    marginBottom: 8 
                  }}>
                    Add work
                  </div>
                  <div style={{ 
                    fontSize: 12, 
                    color: '#9ca3af' 
                  }}>
                    Drag & drop files or click to browse
                  </div>
                  <input
                    id="file-input"
                    type="file"
                    multiple
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                    accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.zip,.rar"
                  />
                </div>

                {/* Selected Files */}
                {selectedFiles.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ 
                      fontSize: 14, 
                      fontWeight: 600, 
                      marginBottom: 8,
                      color: '#374151'
                    }}>
                      Selected files ({selectedFiles.length}):
                    </h4>
                    {selectedFiles.map((file, index) => (
                      <div
                        key={index}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 12px',
                          background: '#f3f4f6',
                          borderRadius: 8,
                          marginBottom: 4,
                          fontSize: 12
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>{file.name}</div>
                          <div style={{ color: '#6b7280' }}>{formatFileSize(file.size)}</div>
                        </div>
                        <button
                          onClick={() => removeFile(index)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            fontSize: 16
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  onClick={submitWork}
                  disabled={selectedFiles.length === 0}
                  style={{
                    background: selectedFiles.length > 0 ? '#10b981' : '#d1d5db',
                    color: 'white',
                    border: 'none',
                    borderRadius: 12,
                    padding: '12px 24px',
                    fontSize: 16,
                    fontWeight: 600,
                    cursor: selectedFiles.length > 0 ? 'pointer' : 'not-allowed',
                    width: '100%',
                    transition: 'all 0.2s'
                  }}
                >
                  Submit
                </button>
              </>
            )}

            {/* Submitted Work Display */}
            {submission.status === 'Submitted' && (
              <div>
                <div style={{ 
                  background: '#ecfdf5', 
                  padding: 16, 
                  borderRadius: 8,
                  marginBottom: 16
                }}>
                  <div style={{ 
                    color: '#10b981', 
                    fontWeight: 600, 
                    marginBottom: 8 
                  }}>
                    ✓ Assignment submitted
                  </div>
                  <div style={{ 
                    fontSize: 12, 
                    color: '#6b7280' 
                  }}>
                    Submitted on {new Date(submission.submittedAt).toLocaleDateString()}
                  </div>
                </div>

                {/* Submitted Files */}
                <div>
                  <h4 style={{ 
                    fontSize: 14, 
                    fontWeight: 600, 
                    marginBottom: 8,
                    color: '#374151'
                  }}>
                    Submitted files:
                  </h4>
                  {submission.files.map((file, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '8px 12px',
                        background: '#f3f4f6',
                        borderRadius: 8,
                        marginBottom: 4,
                        fontSize: 12
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>{file.name}</div>
                      <div style={{ color: '#6b7280' }}>{formatFileSize(file.size)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}