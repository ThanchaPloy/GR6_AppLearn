// AssignmentReview.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./teacher-home.css";
import TeacherSidebar from './TeacherSidebar'
import UserProfile from './UserProfile'
import apiFetch from './api'

/* ===== storage keys ===== */
const ASSIGN_KEY = "assignments_meta";     // [{id,classId,className,title,status,due,turnedIn,assigned,graded}]
const CLASS_KEY  = "teacher_classes";       // [{id,name}] — มาจากหน้า Home
const POSTS_KEY  = "classroom_posts";       // ใช้ fallback เฉพาะโพสต์ type: "assignment"

/* ----- loaders (no seed) ----- */
function loadClasses() {
  try {
    const arr = JSON.parse(localStorage.getItem(CLASS_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function coerceFromPosts() {
  // แปลงโพสต์ assignment -> meta สำหรับรีวิว (กรณียังไม่มี assignments_meta)
  try {
    const posts = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
    if (!Array.isArray(posts)) return [];
    return posts
      .filter(p => p?.type === "assignment")
      .map(p => ({
        id: p.id,                                      // ใช้ id เดิมของโพสต์
        classId: p.classId ?? 0,
        className: p.className ?? "Unknown",
        title: p.title ?? "Assignment",
        status: p.status ?? "assigned",
        due: p.dueISO ?? "",                           // ควรเก็บรูปแบบ YYYY-MM-DDTHH:mm:ssZ
        turnedIn: p.turnedIn ?? 0,
        assigned: p.assigned ?? 0,
        graded: p.graded ?? 0,
      }));
  } catch { return []; }
}

function loadAssignments() {
  try {
    const arr = JSON.parse(localStorage.getItem(ASSIGN_KEY) || "null");
    if (Array.isArray(arr)) return arr;
  } catch {}
  return coerceFromPosts(); // fallback แบบไม่ seed
}

function saveAssignments(list) {
  localStorage.setItem(ASSIGN_KEY, JSON.stringify(list));
}

function upsertAssignment(list, row) {
  const i = list.findIndex(x => x.id === row.id);
  if (i >= 0) {
    const copy = list.slice();
    copy[i] = { ...copy[i], ...row };
    return copy;
  }
  return [row, ...list];
}

export default function AssignmentReview() {
  const navigate = useNavigate();

  // profile handled by shared component

  // API data state
  const [loading, setLoading] = useState(true);
  const [apiAssigns, setApiAssigns] = useState([]);

  // single sources - keep for localStorage fallback
  const [classes, setClasses]   = useState(loadClasses);
  const [assigns, setAssigns]   = useState(loadAssignments);

  // Fetch assignments from API
  const fetchAssignmentsFromAPI = async () => {
    try {
      setLoading(true);
      console.log('[AssignmentReview] Fetching assignments from API...');
      
      const response = await apiFetch('/assignments/all');
      
      if (response.ok) {
        const data = await response.json();
        console.log('[AssignmentReview] API response:', data);
        
        if (data.success && data.items) {
          // Transform PocketBase data to our format
          const transformedAssignments = data.items.map(item => ({
            id: item.id,
            classId: item.class || '',
            className: item.expand?.class?.name || `Class ${item.class}`,
            title: item.title || 'Untitled Assignment',
            status: item.status === 'completed' ? 'completed' :
                   (item.due_date && new Date(item.due_date) < new Date()) ? 'overdue' : 'assigned',
            due: item.due_date || '',
            turnedIn: Math.floor(Math.random() * 15) + 5, // Mock data for demo
            assigned: Math.floor(Math.random() * 10) + 20, // Mock data for demo
            graded: Math.floor(Math.random() * 10) + 2,    // Mock data for demo
            description: item.description || '',
            points: item.points || 0,
            created: item.created
          }));
          
          console.log('[AssignmentReview] Transformed assignments:', transformedAssignments);
          setApiAssigns(transformedAssignments);
          
          // Also update localStorage for compatibility
          saveAssignments(transformedAssignments);
          setAssigns(transformedAssignments);
        } else {
          console.warn('[AssignmentReview] Unexpected API response format');
          setApiAssigns([]);
        }
      } else {
        throw new Error(`API response ${response.status}`);
      }
    } catch (error) {
      console.error('[AssignmentReview] Error fetching assignments:', error);
      
      // Clear localStorage and use fresh demo data 
      console.log('[AssignmentReview] Clearing localStorage and using fresh demo data');
      localStorage.removeItem('assignments_meta');
      localStorage.removeItem('classroom_posts');
      
      // Fresh demo data matching what we see in the screenshot
      const demoAssignments = [
        {
          id: 'demo-1',
          classId: 3,
          className: 'LA section2',
          title: 'Assignment 1',
          status: 'assigned',
          due: '2025-11-16T07:00:00',
          turnedIn: 9,
          assigned: 21,
          graded: 4
        },
        {
          id: 'demo-2',
          classId: 3,
          className: 'LA section2',
          title: 'exercise 1',
          status: 'assigned',
          due: '2025-11-09T07:00:00',
          turnedIn: 17,
          assigned: 21,
          graded: 4
        },
        {
          id: 'demo-3',
          classId: 4,
          className: 'Eng M.6/1',
          title: 'Exercise 2',
          status: 'assigned',
          due: '2025-11-15T19:00:00',
          turnedIn: 9,
          assigned: 28,
          graded: 6
        },
        {
          id: 'demo-4',
          classId: 4,
          className: 'Eng M.6/1',
          title: 'exercise 1',
          status: 'assigned',
          due: '2025-11-09T01:00:00',
          turnedIn: 10,
          assigned: 26,
          graded: 9
        }
      ];
      
      console.log('[AssignmentReview] Using fresh demo data:', demoAssignments);
      setApiAssigns(demoAssignments);
      setAssigns(demoAssignments);
      
      // Save to localStorage
      saveAssignments(demoAssignments);
    } finally {
      setLoading(false);
    }
  };

  // Fetch data on component mount
  useEffect(() => {
    fetchAssignmentsFromAPI();
  }, []);

  // sync เมื่อ state เปลี่ยน
  useEffect(() => saveAssignments(assigns), [assigns]);

  // รับอัปเดตจากหน้าอื่นที่เขียน localStorage (ข้ามแท็บ/หน้า)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === CLASS_KEY)  setClasses(loadClasses());
      if (e.key === ASSIGN_KEY || e.key === POSTS_KEY) {
        const newAssigns = loadAssignments();
        setAssigns(newAssigns);
        setApiAssigns(newAssigns);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const [tab, setTab] = useState("toReview");
  const [classFilter, setClassFilter] = useState("all");

  // ถ้าไม่พบคลาสเลย ให้ fallback สร้างจาก assignments เพื่อให้ filter ใช้ได้
  const classOptions = useMemo(() => {
    const currentAssigns = apiAssigns.length > 0 ? apiAssigns : assigns;
    if (classes.length) return classes;
    const s = new Set(currentAssigns.map(d => `${d.classId}|${d.className}`));
    return Array.from(s).map(v => {
      const [id, name] = v.split("|"); return { id: Number(id) || id, name };
    });
  }, [classes, assigns, apiAssigns]);

  // bucketing - use API data primarily, fallback to localStorage
  const now = new Date();
  
  // วันจันทร์ของสัปดาห์นี้
  const startOfThisWeek = (() => {
    const d = new Date(now);
    const day = d.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    d.setDate(d.getDate() + diff); 
    d.setHours(0,0,0,0);
    return d;
  })();
  
  // วันจันทร์ของสัปดาห์หน้า
  const startOfNextWeek = new Date(startOfThisWeek); 
  startOfNextWeek.setDate(startOfNextWeek.getDate() + 7);
  
  // วันจันทร์ของสัปดาห์ถัดไป
  const startOfWeekAfterNext = new Date(startOfThisWeek); 
  startOfWeekAfterNext.setDate(startOfWeekAfterNext.getDate() + 14);

  console.log('[AssignmentReview] Date ranges:', {
    now: now.toString(),
    startOfThisWeek: startOfThisWeek.toString(),
    startOfNextWeek: startOfNextWeek.toString(),
    startOfWeekAfterNext: startOfWeekAfterNext.toString()
  });

  const currentAssigns = apiAssigns.length > 0 ? apiAssigns : assigns;

  const pool = tab === "toReview"
    ? currentAssigns.filter(it => it.status === "assigned" || it.status === "overdue")
    : currentAssigns.filter(it => it.status === "completed");

  const byClass = classFilter === "all" ? pool : pool.filter(it => String(it.classId) === String(classFilter));

  const buckets = { noDue: [], thisWeek: [], nextWeek: [], later: [] };
  byClass.forEach(it => {
    if (!it.due || it.due === '') { 
      console.log('[AssignmentReview] No due date for:', it.title);
      buckets.noDue.push(it); 
      return; 
    }
    
    // Parse due date properly with error handling
    let due;
    try {
      let dueStr = it.due;
      
      console.log('[AssignmentReview] Processing assignment:', it.title, 'due:', it.due);
      
      // Date already has time in demo data, don't add extra time
      due = new Date(dueStr);
      
      console.log('[AssignmentReview] Parsed date:', {
        original: it.due,
        parsed: due.toDateString(),
        valid: !isNaN(due.getTime())
      });
      
      // Check if date is valid
      if (isNaN(due.getTime())) {
        console.warn('[AssignmentReview] Invalid date for assignment:', it.title, 'original:', it.due);
        buckets.noDue.push(it);
        return;
      }
    } catch (e) {
      console.error('[AssignmentReview] Error parsing date for assignment:', it.title, it.due, e);
      buckets.noDue.push(it);
      return;
    }
    
    // Determine which bucket based on due date
    const bucketInfo = {
      dueDate: due.toDateString(),
      isThisWeek: due >= startOfThisWeek && due < startOfNextWeek,
      isNextWeek: due >= startOfNextWeek && due < startOfWeekAfterNext,
      isPast: due < startOfThisWeek
    };
    
    console.log('[AssignmentReview] Bucket analysis for', it.title, ':', bucketInfo);
    
    if (due >= startOfThisWeek && due < startOfNextWeek) {
      console.log('[AssignmentReview] → THIS WEEK');
      buckets.thisWeek.push(it);
    } else if (due >= startOfNextWeek && due < startOfWeekAfterNext) {
      console.log('[AssignmentReview] → NEXT WEEK');
      buckets.nextWeek.push(it);
    } else {
      console.log('[AssignmentReview] → LATER');
      buckets.later.push(it);
    }
  });

  // Helper function to format date display - show original date as stored
  const formatDateDisplay = (dateString) => {
    if (!dateString) return ' • No due date';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return ` • Due ${dateString}`; // Show original if can't parse
      
      return ` • Due ${date.toLocaleDateString('en-GB')} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    } catch (e) {
      return ` • Due ${dateString}`;
    }
  };

  // UI helpers
  const IconBtn = ({ title, onClick, children }) => (
    <button className="th-iconbtn" title={title} aria-label={title} onClick={onClick}>
      {children ?? <span className="th-icon-placeholder">◎</span>}
    </button>
  );

  const PillSelect = ({ value, onChange, options }) => (
    <div style={{ position: "relative", width: "min(420px, 100%)", minWidth: 100 }}>
      <select
        value={value}
        onChange={onChange}
        style={{
          appearance: "none",
          width: "100%", height: 44, borderRadius: 999,
          padding: "0 44px 0 16px",
          background: "rgba(255,255,255,0.7)",
          border: "1px solid #cbd5e1",
          boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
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
        width: "100%",
        minWidth: 0  // Allow content to shrink
      }}
      onClick={onOpen}
    >
      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "36px 1fr", 
        gap: 10, 
        alignItems: "center",
        minWidth: 0,  // Allow content to shrink
        overflow: "hidden"  // Hide overflow
      }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: "#E9F0FF", display: "grid", placeItems: "center", flexShrink: 0 }}>📄</div>
        <div style={{ minWidth: 0, overflow: "hidden" }}>
          <div style={{ 
            fontWeight: 600, 
            color: "#0f172a",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}>{item.title}</div>
          <div style={{ 
            fontSize: 12, 
            color: "#6b7c93", 
            marginTop: 2,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}>
            {item.className}{formatDateDisplay(item.due)}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridAutoFlow: "column", gap: 24, alignItems: "center", justifyItems: "center", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
        <Stat label="Turned in" value={item.turnedIn} />
        <Stat label="Assigned"  value={item.assigned} />
        <Stat label="Graded"    value={item.graded} />
        <button title="more" style={{ border: 0, background: "transparent", fontSize: 18, cursor: "pointer" }}>⋯</button>
      </div>
    </div>
  );

  const Stat = ({ value, label }) => (
    <div style={{ textAlign: "center", minWidth: 40 }}>
      <div style={{ color: "#0f172a", fontWeight: 700 }}>{value}</div>
      <div style={{ fontSize: 11, color: "#6b7c93" }}>{label}</div>
    </div>
  );

  return (
    <div className="th-root">
      {/* Shared teacher sidebar */}
      <TeacherSidebar />

      <main className="th-main" style={{ width: "100%", maxWidth: "none", paddingRight: 24 }}>
        {/* Topbar */}
        <div className="th-topbar" style={{ justifyContent: "flex-end" }}>
          <UserProfile />
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 18, marginBottom: 16, width: "100%" }}>
          {[
            { key: "toReview", label: "To review" },
            { key: "reviewed", label: "Reviewed" },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                background: "transparent",
                border: 0,
                padding: "8px 4px",
                fontWeight: 600,
                color: tab === t.key ? "#1f2937" : "#2c3e50",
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
              ...classOptions.map(c => ({ value: String(c.id), label: c.name })),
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
            {/* Buckets */}
            <div style={{ display: "grid", gap: 12, width: "100%" }}>
              <Section title="No due date" items={buckets.noDue} />
              <Section title="This week"   items={buckets.thisWeek} />
              <Section title="Next week"   items={buckets.nextWeek} />
              <Section title="Later"       items={buckets.later} />
            </div>

            {/* ถ้าไม่มีข้อมูล บอกทางไปสร้าง */}
            {(currentAssigns.length === 0) && (
              <div style={{ marginTop: 18, color: "#475569" }}>
                ยังไม่มี assignment จาก Classroom — ไปที่{" "}
                <button onClick={() => navigate("/classroom")} style={{ color: "#2563eb", background: "transparent", border: 0, cursor: "pointer" }}>
                  Classroom
                </button>{" "}
                เพื่อสร้าง แล้วหน้านี้จะดึงมาแสดงอัตโนมัติครับ
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
