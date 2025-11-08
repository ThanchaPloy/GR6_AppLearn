import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Home from './Home'
import Login from './Login'
import Signup from './Signup'
import TeacherHome from './TeacherHome'
import StudentHome from './StudentHome'
import Classroom from './Classroom'
import CalendarTeacher from './CalendarTeacher'
import StudentCalendar from './StudentCalendar'
import AssignStudent from './AssignStudent'
import ClassroomAssignments from './Assignmentpost'
import AssignmentReview from './AssignmentReview'
import AssignmentGrade from './AssignmentGrade'
import AssignmentDetail from './AssignmentDetail'
import MaterialDetail from './MaterialDetail'
import QuizzTeacher from './QuizzTeacher'
import QuizManage from './QuizManage'; 
import AssignmentTeacher from './AssignmentTeacher';
import Meet from "./Meet.jsx"
import Dashboard from "./Dashboard";
import Members from './Members.jsx'
import Grades from './Grades.jsx'
import DoQuiz from "./DoQuiz";
import StudentQuiz from "./StudentQuiz";
import Store from './Store'
import StudentAssignmentDetail from './StudentAssignmentDetail'
import './RouteTransition.css'

export default function App() {
  const location = useLocation()

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div key={location.pathname} className="route-container">
      <Routes location={location}>
      {/* Public Routes - ทุกคนเข้าถึงได้ */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      
      {/* All Routes - ไม่มีการจำกัดสิทธิ์ */}
      <Route path="/teacher" element={<TeacherHome />} />
      <Route path="/calendar" element={<CalendarTeacher />} />
      <Route path="/quiz" element={<QuizzTeacher />} />
      <Route path="/quiz/:quizId" element={<QuizManage />} />
      <Route path="/assignments/manage/:assignmentId" element={<AssignmentTeacher />} />
      <Route path="/assignments/review" element={<AssignmentReview />} />
      <Route path="/assignment/grade/:assignmentId" element={<AssignmentGrade />} />
      <Route path="/assign-student" element={<AssignStudent />} />
      <Route path="/meet" element={<Meet />} />
      
      <Route path="/student" element={<StudentHome />} />
      <Route path="/student/calendar" element={<StudentCalendar />} />
      <Route path="/student/quiz" element={<StudentQuiz />} />
      <Route path="/student/quiz/do/:id" element={<DoQuiz />} />
      <Route path="/student/assignment/:assignmentId" element={<StudentAssignmentDetail />} />
      
      <Route path="/classroom" element={<Classroom />} />
      <Route path="/classroom/assignments" element={<ClassroomAssignments />} />
      <Route path="/assignment/:assignmentId" element={<AssignmentDetail />} />
      <Route path="/material/:materialId" element={<MaterialDetail />} />
      <Route path="/classroom/dashboard" element={<Dashboard />} />
      <Route path="/classroom/members" element={<Members />} />
      <Route path="/classroom/grades" element={<Grades />} />
      <Route path="/store" element={<Store />} />
      
      {/* Redirect Routes */}
      <Route path="/cart" element={<Navigate to="/store" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    
      </Routes>
    </div>
  )
}
