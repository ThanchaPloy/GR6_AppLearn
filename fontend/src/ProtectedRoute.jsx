import { Navigate, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'

/**
 * Protected Route Component
 * ป้องกันการเข้าถึงหน้าที่ไม่มีสิทธิ์ตาม role
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const [isChecking, setIsChecking] = useState(true)
  const [userRole, setUserRole] = useState(null)
  const [showUnauthorized, setShowUnauthorized] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    // ตรวจสอบ role จาก localStorage
    const role = localStorage.getItem('userRole') || localStorage.getItem('role')
    setUserRole(role)
    setIsChecking(false)
    
    console.log('🔐 Protected Route Check:', {
      currentRole: role,
      allowedRoles: allowedRoles,
      hasAccess: allowedRoles.includes(role)
    })
    
    // ถ้าไม่มีสิทธิ์ แสดงหน้า unauthorized
    if (role && !allowedRoles.includes(role)) {
      setShowUnauthorized(true)
      
      // แจ้งเตือนและ redirect หลัง 2 วินาที
      setTimeout(() => {
        const redirectPath = role === 'teacher' ? '/teacher' : '/student'
        alert(`⚠️ Access Denied!\n\nYou don't have permission to access this page.\nRedirecting to ${role} home page...`)
        navigate(redirectPath, { replace: true })
      }, 2000)
    }
  }, [allowedRoles, navigate])

  // กำลังตรวจสอบ
  if (isChecking) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        background: '#f5f5f5',
        color: '#666',
        fontSize: '18px'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔐</div>
          <div>Checking permissions...</div>
        </div>
      </div>
    )
  }

  // ไม่มี role (ยังไม่ login)
  if (!userRole) {
    console.log('⚠️ No role found - redirecting to login')
    return <Navigate to="/login" replace />
  }

  // ไม่มีสิทธิ์เข้าถึง - แสดงหน้า Unauthorized
  if (showUnauthorized) {
    console.log('🚫 Access denied - showing unauthorized page')
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}>
        <div style={{
          background: 'white',
          borderRadius: '20px',
          padding: '60px 40px',
          maxWidth: '500px',
          width: '100%',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '80px', marginBottom: '20px' }}>🚫</div>
          
          <h1 style={{
            fontSize: '32px',
            fontWeight: '800',
            color: '#EF4444',
            marginBottom: '16px'
          }}>
            Access Denied
          </h1>
          
          <p style={{
            fontSize: '18px',
            color: '#6B7280',
            marginBottom: '16px',
            lineHeight: '1.6'
          }}>
            You don't have permission to access this page.
          </p>
          
          <p style={{
            fontSize: '16px',
            color: '#9CA3AF',
            padding: '12px 20px',
            background: '#F3F4F6',
            borderRadius: '8px',
            marginBottom: '24px'
          }}>
            Your role: <strong style={{ color: '#4B5563' }}>{userRole}</strong>
            <br />
            Required: <strong style={{ color: '#4B5563' }}>{allowedRoles.join(' or ')}</strong>
          </p>
          
          <p style={{
            fontSize: '14px',
            color: '#9CA3AF'
          }}>
            Redirecting to your home page...
          </p>
        </div>
      </div>
    )
  }

  // มีสิทธิ์เข้าถึง - แสดงหน้าปกติ
  console.log('✅ Access granted')
  return children
}
