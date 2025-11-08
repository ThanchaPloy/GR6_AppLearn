import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./teacher-home.css";
import StudentSidebar from './StudentSidebar'
import UserProfile from './UserProfile'
import apiFetch from './api'

export default function AssignStudent() {
  const navigate = useNavigate();

  const [tab, setTab] = useState("assigned");
  const [classFilter, setClassFilter] = useState("all");

  // State for assignments from database
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch assignments from API
  const fetchAssignments = async () => {
    try {
      setLoading(true);
      console.log('[AssignStudent] Fetching assignments...');
      
      const response = await apiFetch('/assignments/all');
      
      if (response.ok) {
        const data = await response.json();
        console.log('[AssignStudent] API response:', data);
        
        if (data.success && data.items) {
          // Transform PocketBase data to our format
          const transformedAssignments = data.items.map(item => ({
            id: item.id,
            title: item.title || 'Untitled Assignment',
            classId: item.class || '',
            className: item.expand?.class?.name || `Class ${item.class}`,
            due: item.due_date || '',
            status: item.status === 'completed' ? 'completed' : 
                   (item.due_date && new Date(item.due_date) < new Date()) ? 'overdue' : 'assigned',
            description: item.description || '',
            points: item.points || 0,
            created: item.created
          }));
          
          console.log('[AssignStudent] Transformed assignments:', transformedAssignments);
          setAssignments(transformedAssignments);
        } else {
          console.warn('[AssignStudent] Unexpected API response format');
          setAssignments([]);
        }
      } else {
        throw new Error(`API response ${response.status}`);
      }
    } catch (error) {
      console.error('[AssignStudent] Error fetching assignments:', error);
      
      // Clear localStorage to avoid old data issues
      console.log('[AssignStudent] Clearing localStorage and using fresh demo data');
      localStorage.removeItem('assignments_meta');
      localStorage.removeItem('classroom_posts');
      
      // Fresh demo data with current date format
      const today = new Date();
      const demoAssignments = [
        { 
          id: 'demo-1', 
          title: 'Assignment 1', 
          classId: 3, 
          className: 'LA section2', 
          due: '2025-11-16', 
          status: 'assigned' 
        },
        { 
          id: 'demo-2', 
          title: 'exercise 1', 
          classId: 3, 
          className: 'LA section2', 
          due: '2025-11-09', 
          status: 'assigned' 
        },
        { 
          id: 'demo-3', 
          title: 'Exercise 2', 
          classId: 4, 
          className: 'Eng M.6/1', 
          due: '2025-11-15', 
          status: 'assigned' 
        },
        { 
          id: 'demo-4', 
          title: 'exercise 1 (duplicate)', 
          classId: 4, 
          className: 'Eng M.6/1', 
          due: '2025-11-09', 
          status: 'assigned' 
        },
        { 
          id: 'demo-5', 
          title: 'Vector HW', 
          classId: 2, 
          className: 'Math M4/2', 
          due: '', 
          status: 'assigned' 
        },
      ];
      
      console.log('[AssignStudent] Using fresh demo data:', demoAssignments);
      setAssignments(demoAssignments);
    } finally {
      setLoading(false);
    }
  };

  // Fetch data on component mount
  useEffect(() => {
    fetchAssignments();
  }, []);

  // compute buckets based on due date
  const buckets = useMemo(() => {
    const now = new Date();
    
    // วันจันทร์ของสัปดาห์นี้ (4 Nov 2025)
    const startOfThisWeek = (() => {
      const d = new Date(now);
      const day = d.getDay();
      const diff = (day === 0 ? -6 : 1) - day; // Monday start
      d.setDate(d.getDate() + diff);
      d.setHours(0,0,0,0);
      return d;
    })();
    
    // วันจันทร์ของสัปดาห์หน้า (11 Nov 2025)
    const startOfNextWeek = new Date(startOfThisWeek); 
    startOfNextWeek.setDate(startOfNextWeek.getDate() + 7);
    
    // วันจันทร์ของสัปดาห์ถัดไป (18 Nov 2025)
    const startOfWeekAfterNext = new Date(startOfThisWeek); 
    startOfWeekAfterNext.setDate(startOfWeekAfterNext.getDate() + 14);

    console.log('[AssignStudent] Date ranges:', {
      now: now.toDateString(),
      startOfThisWeek: startOfThisWeek.toDateString(),
      startOfNextWeek: startOfNextWeek.toDateString(),
      startOfWeekAfterNext: startOfWeekAfterNext.toDateString()
    });

    const out = { noDue: [], thisWeek: [], nextWeek: [], later: [] };
    
    assignments.filter(d => d.status === tab).forEach(it => {
      if (!it.due || it.due === '') { 
        console.log('[AssignStudent] No due date for:', it.title);
        out.noDue.push(it); 
        return;
      }
      
      // Parse due date with detailed logging
      let due;
      try {
        let dueStr = it.due;
        
        console.log('[AssignStudent] Processing assignment:', it.title, 'due:', it.due);
        
        // Add time if not present (assume end of day)
        if (!dueStr.includes('T') && !dueStr.includes(' ')) {
          dueStr = dueStr + 'T23:59:59';
        }
        
        due = new Date(dueStr);
        
        console.log('[AssignStudent] Parsed date:', {
          original: it.due,
          processed: dueStr,
          parsed: due.toDateString(),
          valid: !isNaN(due.getTime())
        });
        
        // Check if date is valid
        if (isNaN(due.getTime())) {
          console.warn('[AssignStudent] Invalid date for assignment:', it.title, 'original:', it.due);
          out.noDue.push(it);
          return;
        }
      } catch (e) {
        console.error('[AssignStudent] Error parsing date for assignment:', it.title, it.due, e);
        out.noDue.push(it);
        return;
      }
      
      // Determine which bucket based on due date
      const bucketInfo = {
        dueDate: due.toDateString(),
        isThisWeek: due >= startOfThisWeek && due < startOfNextWeek,
        isNextWeek: due >= startOfNextWeek && due < startOfWeekAfterNext,
        isPast: due < startOfThisWeek
      };
      
      console.log('[AssignStudent] Bucket analysis for', it.title, ':', bucketInfo);
      
      // แบ่งตามสัปดาห์
      if (due >= startOfThisWeek && due < startOfNextWeek) {
        console.log('[AssignStudent] → THIS WEEK');
        out.thisWeek.push(it);
      } else if (due >= startOfNextWeek && due < startOfWeekAfterNext) {
        console.log('[AssignStudent] → NEXT WEEK');
        out.nextWeek.push(it);
      } else {
        console.log('[AssignStudent] → LATER');
        out.later.push(it);
      }
    });
    
    console.log('[AssignStudent] Final bucket results:', {
      noDue: out.noDue.length,
      thisWeek: out.thisWeek.length,
      nextWeek: out.nextWeek.length,
      later: out.later.length
    });
    
    return out;
  }, [assignments, tab]);

  // Get unique classes for filter dropdown
  const classes = useMemo(() => {
    const classMap = new Map();
    assignments.forEach(assignment => {
      classMap.set(assignment.classId, assignment.className);
    });
    return Array.from(classMap.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments]);

  // UI Helper Components แบบเดียวกับฝั่งครู
  const PillSelect = ({ value, onChange, options }) => (
    <div style={{ 
      position: "relative", 
      display: "inline-block",
      minWidth: 140,
      background: "#f8fafc", 
      borderRadius: 12, 
      border: "1px solid #e2e8f0",
    }}>
      <select
        value={value}
        onChange={onChange}
        style={{
          width: "100%", height: 40, padding: "0 36px 0 12px", 
          border: "none", borderRadius: 12, background: "transparent",
          fontWeight: 600, color: "#0f172a", outline: "none",
        }}
      >
        {options.map(o => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
      <div style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 16, color: "#334155" }}>▾</div>
    </div>
  );

  const Section = ({ title, items }) => {
    const [open, setOpen] = useState(true);
    return (
      <div className="th-card" style={{ borderRadius: 16, padding: 0, overflow: "hidden", width: "100%" }}>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", padding: "12px 16px", cursor: "pointer" }}
          onClick={() => setOpen(v => !v)}
        >
          <div style={{ color: "#0f172a", fontWeight: 600 }}>{title}</div>
          <div style={{ color: "#0f172a", display: "flex", alignItems: "center", gap: 10 }}>
            <span>{items.length}</span>
            <span style={{ transform: `rotate(${open ? 0 : 90}deg)` }}>▾</span>
          </div>
        </div>
        {open && (
          <div style={{ display: "grid", gap: 8, padding: "8px 12px 14px" }}>
            {items.length === 0 && <div style={{ color: "#6b7c93", fontSize: 14, padding: "6px 4px" }}>No items</div>}
            {items.map(it => (
              <Row key={it.id} item={it} onOpen={() => navigate(`/assignment/${it.id}`)} />
            ))}
          </div>
        )}
      </div>
    );
  };

  const Row = ({ item, onOpen }) => (
    <div
      className="th-card"
      style={{ 
        display: "grid", 
        gridTemplateColumns: "1fr auto", 
        alignItems: "center", 
        borderRadius: 14, 
        cursor: "pointer", 
        padding: "10px 12px", 
        width: "100%" 
      }}
      onClick={onOpen}
    >
      <div style={{ display: "grid", gridTemplateColumns: "36px 1fr", gap: 10, alignItems: "center" }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: "#E9F0FF", display: "grid", placeItems: "center" }}>📄</div>
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{item.title}</div>
          <div style={{ fontSize: 12, color: "#6b7c93", marginTop: 2 }}>
            {item.className}{formatDateDisplay(item.due)}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#6b7c93", fontSize: 12 }}>
        <span style={{
          padding: "4px 8px",
          borderRadius: 6,
          background: item.status === 'completed' ? "#dcfce7" : item.status === 'overdue' ? "#fee2e2" : "#dbeafe",
          color: item.status === 'completed' ? "#15803d" : item.status === 'overdue' ? "#dc2626" : "#2563eb",
          fontWeight: 500
        }}>
          {item.status === 'assigned' ? 'To turn in' : item.status}
        </span>
      </div>
    </div>
  );

  // Helper function to format date display
  const formatDateDisplay = (dateString) => {
    if (!dateString) return ' • No due date';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return ` • Due ${dateString}`; // Show original if can't parse
      
      return ` • Due ${date.toLocaleDateString('en-GB')}`;
    } catch (e) {
      return ` • Due ${dateString}`;
    }
  };

  return (
    <div className="th-root">
      {/* Student Sidebar */}
      <StudentSidebar />

      <main className="th-main" style={{ width: "100%", maxWidth: "none", paddingRight: 24 }}>
        {/* Topbar */}
        <div className="th-topbar" style={{ justifyContent: "flex-end" }}>
          <UserProfile />
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 18, marginBottom: 16, width: "100%" }}>
          {[
            { key: "assigned", label: "Assigned" },
            { key: "overdue", label: "Overdue" },
            { key: "completed", label: "Completed" },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                background: "transparent",
                border: 0,
                padding: "8px 4px",
                fontWeight: 600,
                color: tab === t.key ? "#1f2937" : "#6b7280",
                borderBottom: `3px solid ${tab === t.key ? "#6366f1" : "transparent"}`,
                cursor: "pointer",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Filter */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr", alignItems: "center", marginBottom: 10, width: "100%" }}>
          <PillSelect
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={[
              { value: "all", label: "All Classes" },
              ...classes.map(c => ({ value: String(c.id), label: c.name })),
            ]}
          />
        </div>

        {/* Loading state */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
            Loading assignments...
          </div>
        ) : (
          <>
            {/* Buckets แบบใหม่ */}
            <div style={{ display: "grid", gap: 12, width: "100%" }}>
              <Section title="No due date" items={buckets.noDue} />
              <Section title="This week" items={buckets.thisWeek} />
              <Section title="Next week" items={buckets.nextWeek} />
              <Section title="Later" items={buckets.later} />
            </div>

            {/* ถ้าไม่มีข้อมูล */}
            {assignments.length === 0 && (
              <div style={{ marginTop: 18, color: "#475569" }}>
                No assignments found.
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
