// src/AssignmentTeacher.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./teacher-home.css";
import TeacherSidebar from './TeacherSidebar'
import UserProfile from './UserProfile'
import apiFetch from './api'

export default function AssignmentTeacher() {
  const navigate = useNavigate();

  // profile handled by shared UserProfile

  // ---------- real data from API ----------
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch assignments from API
  const fetchAssignments = async () => {
    try {
      setLoading(true);
      console.log('[AssignmentTeacher] Fetching assignments...');
      
      // ลองดึงข้อมูลจาก localStorage ก่อน
      const savedAssignments = localStorage.getItem('assignments');
      if (savedAssignments) {
        const assignmentsData = JSON.parse(savedAssignments);
        console.log('[AssignmentTeacher] Found assignments in localStorage:', assignmentsData);
        
        // แปลงข้อมูลให้เป็นรูปแบบที่ใช้ใน UI
        const formattedAssignments = assignmentsData.map(assign => ({
          id: assign.id,
          title: assign.title,
          subtitle: `Due ${assign.due_date ? new Date(assign.due_date).toLocaleDateString('en-GB', { 
            day: '2-digit', month: 'short', year: 'numeric' 
          }) : 'No due date'}, ${assign.due_time || '23:59'}`,
          turnedIn: 0,
          assigned: 25,
          graded: 0,
          status: 'assigned',
          dueDate: assign.due_date,
          description: assign.description || 'Assignment description',
          points: assign.points || 10
        }));

        setItems(formattedAssignments);
        setLoading(false);
        return;
      }

      // ถ้าไม่พบข้อมูลใน localStorage ใช้ mock data
      const mockAssignments = [
        {
          id: 'mock-1',
          title: 'Matrix Assignment',
          subtitle: 'Math M4/1 • Due 10 Nov. 2025, 23:59',
          turnedIn: 5,
          assigned: 25,
          graded: 2,
          status: 'assigned',
          dueDate: '2025-11-10',
          description: 'Complete matrix calculations and submit',
          points: 10
        },
        {
          id: 'mock-2', 
          title: 'Linear Equations',
          subtitle: 'Math M4/1 • Due 15 Nov. 2025, 23:59',
          turnedIn: 3,
          assigned: 25,
          graded: 0,
          status: 'assigned',
          dueDate: '2025-11-15',
          description: 'Solve linear equation systems',
          points: 15
        }
      ];

      console.log('[AssignmentTeacher] Using mock data:', mockAssignments);
      setItems(mockAssignments);

      // Real API call
      const response = await apiFetch('/assignments/all');

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('[AssignmentTeacher] API response:', data);

      if (data.success && data.items) {
        const transformedItems = data.items.map(assignment => ({
          id: assignment.id,
          title: assignment.title || 'Untitled',
          subtitle: `${assignment.expand?.class?.name || 'Class'} • Due ${formatDate(assignment.due_date)}`,
          turnedIn: 0,
          assigned: 0, 
          graded: 0,
          status: assignment.status || 'assigned',
          dueDate: assignment.due_date,
          description: assignment.description,
          points: assignment.points
        }));
        
        setItems(transformedItems);
        console.log('[AssignmentTeacher] Transformed items:', transformedItems);
      } else {
        console.error('[AssignmentTeacher] Failed to fetch assignments:', data.message);
        setItems([]);
      }
    } catch (error) {
      console.error('[AssignmentTeacher] Error fetching assignments:', error);
      // Fallback to mock data on error
      setItems([
        {
          id: 'fallback-1',
          title: 'Sample Assignment',
          subtitle: 'Math • No due date',
          turnedIn: 0,
          assigned: 0,
          graded: 0,
          status: 'assigned',
          dueDate: '',
          description: 'This is a fallback assignment',
          points: 0
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return 'No due date';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-GB', { 
        day: 'numeric', 
        month: 'short', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateString;
    }
  };

  // Load assignments on component mount
  useEffect(() => {
    fetchAssignments();
  }, []);

  // ---------- ui helpers ----------
  const IconBtn = ({ title, onClick, children }) => (
    <button className="th-iconbtn" title={title} aria-label={title} onClick={onClick}>
      {children ?? <span className="th-icon-placeholder">◎</span>}
    </button>
  );

  const Stat = ({ value, label }) => (
    <div style={{ textAlign: "center", minWidth: 56 }}>
      <div style={{ color: "#0f172a", fontWeight: 700 }}>{value}</div>
      <div style={{ fontSize: 11, color: "#6b7c93" }}>{label}</div>
    </div>
  );

  // แท็บ Assignments ให้ไปที่หน้า Assignmentpost ของ Classroom
  const goAssignments = () => navigate("/classroom/assignments");

  // ลิ้งแท็บอื่นไปที่หน้า Classroom พร้อม hash (ปลอดภัยแม้ยังไม่มี route แยก)
  const goClassroom = () => navigate("/classroom");
  const goMembers   = () => navigate("/classroom#members");
  const goGrades    = () => navigate("/classroom#grades");
  const goDashboard = () => navigate("/classroom#dashboard");

  const Row = ({ a }) => {
    const [openMenu, setOpenMenu] = useState(false);
    
    // Handle menu actions
    const handleEdit = (e) => {
      e.stopPropagation();
      setOpenMenu(false);
      console.log("Edit assignment:", a.id);
      // TODO: Implement edit functionality
    };
    
    const handleDelete = async (e) => {
      e.stopPropagation();
      setOpenMenu(false);
      if (!confirm(`Are you sure you want to delete "${a.title}"?`)) return;
      
      try {
        console.log('[AssignmentTeacher] Deleting assignment:', a.id);
        
        // Real API call
        const response = await apiFetch(`/assignments/${a.id}`, {
          method: 'DELETE',
        });
        
        if (response.ok) {
          // Remove from UI
          setItems(prev => prev.filter(item => item.id !== a.id));
          console.log('[AssignmentTeacher] Assignment deleted successfully');
        } else {
          console.error('Failed to delete assignment');
          alert('Failed to delete assignment');
        }
      } catch (error) {
        console.error('Error deleting assignment:', error);
        alert('Error deleting assignment: ' + error.message);
      }
    };
    
    return (
      <div
        className="th-card"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          alignItems: "center",
          padding: "12px 16px",
          borderRadius: 16,
          width: "100%",
          cursor: "pointer",
          minHeight: 72,
        }}
        onClick={() => navigate(`/assignment/${a.id}`)}
      >
        {/* left: icon + text */}
        <div style={{ display: "grid", gridTemplateColumns: "40px 1fr", gap: 12, alignItems: "center" }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: "#E9F0FF",
              display: "grid",
              placeItems: "center",
              color: "#6b7c93",
              fontSize: 16,
            }}
          >
            📄
          </div>
          <div>
            <div style={{ fontWeight: 700, color: "#0f172a" }}>{a.title}</div>
            <div style={{ fontSize: 12, color: "#6b7c93", marginTop: 4 }}>
              {a.subtitle}
              {a.points > 0 && (
                <span style={{ marginLeft: 8, color: "#059669" }}>
                  • {a.points} points
                </span>
              )}
            </div>
          </div>
        </div>

        {/* right: stats + kebab */}
        <div
          style={{
            display: "grid",
            gridAutoFlow: "column",
            alignItems: "center",
            gap: 28,
            justifyItems: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Stat value={a.turnedIn} label="Turned in" />
          <Stat value={a.assigned} label="Assigned" />
          <Stat value={a.graded} label="Graded" />
          <div style={{ position: "relative" }}>
            <button
              title="more"
              onClick={() => setOpenMenu((v) => !v)}
              style={{ border: 0, background: "transparent", fontSize: 18, cursor: "pointer", lineHeight: 1 }}
            >
              ⋮
            </button>
            {openMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: "absolute",
                  right: 0,
                  top: 22,
                  background: "#fff",
                  borderRadius: 10,
                  boxShadow: "0 10px 26px rgba(15,23,42,.18)",
                  overflow: "hidden",
                  minWidth: 140,
                  zIndex: 10,
                }}
              >
                <button 
                  className="th-add-item" 
                  style={{ width: "100%", textAlign: "left" }}
                  onClick={handleEdit}
                >
                  Edit
                </button>
                <button 
                  className="th-add-item" 
                  style={{ width: "100%", textAlign: "left", color: "#b91c1c" }}
                  onClick={handleDelete}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="th-root">
      {/* Shared teacher sidebar */}
      <TeacherSidebar />

      {/* ===== Main (กำหนด maxWidth ให้ยาวพอดีแนวโปรไฟล์) ===== */}
      <main className="th-main" style={{ width: "100%", maxWidth: "1120px", paddingRight: 24 }}>
        {/* Topbar (avatar right) */}
        <div className="th-topbar" style={{ justifyContent: "flex-end" }}>
          <UserProfile />
        </div>

        {/* Tabs (Assignments active + underline) */}
        <div
          style={{
            display: "flex",
            gap: 22,
            alignItems: "center",
            marginBottom: 14,
            width: "100%",
            maxWidth: "980px",
          }}
        >
          {[
            ["Classroom", goClassroom],
            ["Assignments", goAssignments], // หน้านี้
            ["Members", goMembers],
            ["Grades", goGrades],
            ["Dashboard", goDashboard],
          ].map(([label, onClick]) => {
            const active = label === "Assignments";
            return (
              <button
                key={label}
                onClick={onClick}
                style={{
                  background: "transparent",
                  border: 0,
                  padding: "8px 6px",
                  fontWeight: 700,
                  color: active ? "#1f2937" : "#2c3e50",
                  borderBottom: `3px solid ${active ? "#1f2937" : "transparent"}`,
                  cursor: "pointer",
                }}
                title={label}
              >
                {label}
              </button>
            );
          })}

          {/* + Create */}
          {/* + Create + Refresh */}
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 999,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#1f2937",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={fetchAssignments}
              title="Refresh"
              disabled={loading}
            >
              {loading ? "↻" : "🔄"} Refresh
            </button>
            <button
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 999,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#1f2937",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => {
                console.log("Create clicked - going to classroom");
                navigate("/classroom");
              }}
              title="Create New Assignment"
            >
              + Create Assignment
            </button>
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center',
            padding: '40px',
            color: '#6b7c93'
          }}>
            Loading assignments...
          </div>
        )}

        {/* Empty state */}
        {!loading && items.length === 0 && (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column',
            justifyContent: 'center', 
            alignItems: 'center',
            padding: '60px 20px',
            color: '#6b7c93',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📚</div>
            <div style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>No assignments yet</div>
            <div style={{ fontSize: '14px' }}>Create your first assignment by clicking the + Create button</div>
          </div>
        )}

        {/* List container ให้ยาวพอดีกับแนวโปรไฟล์ */}
        <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: "980px" }}>
          {!loading && items.map((a) => (
            <Row key={a.id} a={a} />
          ))}
        </div>
      </main>
    </div>
  );
}
