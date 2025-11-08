import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'

export default function Unauthorized() {
  const navigate = useNavigate()
  
  useEffect(() => {
    // ดึง role เพื่อ redirect ไปหน้าที่เหมาะสม
    const role = localStorage.getItem('userRole') || localStorage.getItem('role')
    
    // Auto redirect หลัง 3 วินาที
    const timer = setTimeout(() => {
      if (role === 'teacher') {
        navigate('/teacher')
      } else if (role === 'student') {
        navigate('/student')
      } else {
        navigate('/login')
      }
    }, 3000)
    
    return () => clearTimeout(timer)
  }, [navigate])
  
  const goHome = () => {
    const role = localStorage.getItem('userRole') || localStorage.getItem('role')
    if (role === 'teacher') {
      navigate('/teacher')
    } else if (role === 'student') {
      navigate('/student')
    } else {
      navigate('/login')
    }
  }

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
        <div style={{
          fontSize: '80px',
          marginBottom: '20px'
        }}>
          🚫
        </div>
        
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
          marginBottom: '30px',
          lineHeight: '1.6'
        }}>
          You don't have permission to access this page.
          <br />
          Please contact your administrator if you believe this is an error.
        </p>
        
        <button
          onClick={goHome}
          style={{
            background: '#667eea',
            color: 'white',
            border: 'none',
            padding: '14px 32px',
            borderRadius: '12px',
            fontSize: '16px',
            fontWeight: '600',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
            transition: 'all 0.2s ease'
          }}
          onMouseOver={(e) => {
            e.target.style.transform = 'translateY(-2px)'
            e.target.style.boxShadow = '0 6px 16px rgba(102, 126, 234, 0.5)'
          }}
          onMouseOut={(e) => {
            e.target.style.transform = 'translateY(0)'
            e.target.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.4)'
          }}
        >
          Go to Home
        </button>
        
        <p style={{
          fontSize: '14px',
          color: '#9CA3AF',
          marginTop: '20px'
        }}>
          Redirecting automatically in 3 seconds...
        </p>
      </div>
    </div>
  )
}
