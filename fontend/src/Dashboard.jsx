import React, { useMemo, useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import apiFetch from './api';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const classId = location.state?.classId || localStorage.getItem('activeClassId');
  const dashboardRef = useRef(null);
  
  const [range, setRange] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [overview, setOverview] = useState({
    students: 0,
    avgAssign: 0,
    avgQuiz: 0,
    avgAttendance: 0,
    submit: 0
  });
  const [students, setStudents] = useState([]);

  // Load real data from backend API
  useEffect(() => {
    if (!classId) {
      console.log('[Dashboard] No classId found');
      setLoading(false);
      return;
    }

    console.log('[Dashboard] Loading data for classId:', classId);

    let mounted = true;
    (async () => {
      try {
        const response = await apiFetch(`/dashboard/class/${classId}`);
        console.log('[Dashboard] API response status:', response.status);
        
        if (!response.ok) throw new Error('Failed to load dashboard');
        const data = await response.json();
        console.log('[Dashboard] Received data:', data);

        if (!mounted) return;

        setOverview(data.overview);
        setStudents(data.studentProgress.map(s => ({
          id: s.id,
          name: s.name,
          avatar: getEmojiFromString(s.id),
          attendance: s.attendance,
          assignment: s.assignment,
          quiz: s.quiz,
          avg: s.avg
        })));
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => { mounted = false; };
  }, [classId]);

  // === PDF ที่จะฝัง/ดาวน์โหลด ===
  const pdfUrl = "/reports/class-dashboard.pdf";

  // ฟังก์ชัน Export PDF จากหน้าจอปัจจุบัน
  const exportToPDF = async () => {
    if (!dashboardRef.current) return;
    
    try {
      setExporting(true);
      console.log('📄 Starting PDF export...');
      
      // รอให้หน้าเว็บเรนเดอร์เสร็จสมบูรณ์
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // จับภาพหน้าจอของ Dashboard
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2, // คุณภาพสูง
        useCORS: true,
        logging: false,
        backgroundColor: '#97B5F5',
        windowWidth: dashboardRef.current.scrollWidth,
        windowHeight: dashboardRef.current.scrollHeight
      });
      
      console.log('✅ Canvas captured:', canvas.width, 'x', canvas.height);
      
      // สร้าง PDF
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });
      
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      
      // ดาวน์โหลดไฟล์
      const fileName = `Dashboard_Overview_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);
      
      console.log('✅ PDF saved:', fileName);
      alert('✅ PDF exported successfully!');
      
    } catch (error) {
      console.error('❌ Error exporting PDF:', error);
      alert('Failed to export PDF. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const goBack = () => {
    console.log('🔙 Back button clicked!');
    console.log('Current location:', window.location.href);
    console.log('History length:', window.history.length);
    
    try {
      // ลองไปหน้าหลักหรือหน้า assignments
      navigate('/assignments');
      console.log('✅ Navigated to /assignments');
    } catch (error) {
      console.error('❌ Navigation error:', error);
      // Fallback: ใช้ window.location
      window.location.href = '/assignments';
    }
  };

  if (loading) {
    return (
      <div className="wrap">
        <Style />
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#fff' }}>
          Loading dashboard...
        </div>
      </div>
    );
  }

  if (!classId) {
    return (
      <div className="wrap">
        <Style />
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#fff' }}>
          No class selected. Please go back to classroom.
        </div>
      </div>
    );
  }

  return (
    <div className="wrap" ref={dashboardRef}>
      <Style />

      {/* Topbar: Back + Title + Export PDF */}
      <div className="topbar">
        <button 
          className="btnBack" 
          onClick={goBack} 
          onMouseEnter={() => console.log('Mouse entered back button')}
          onMouseDown={() => console.log('Mouse down on back button')}
          aria-label="Back"
          style={{ cursor: 'pointer', userSelect: 'none' }}
        >
          ← Back
        </button>
        <h2 className="title">Dashboard</h2>
        <button 
          className="btnDownload" 
          onClick={exportToPDF}
          disabled={exporting}
          style={{
            opacity: exporting ? 0.6 : 1,
            cursor: exporting ? 'not-allowed' : 'pointer'
          }}
        >
          {exporting ? '⏳ Exporting...' : '📄 Export PDF'}
        </button>
      </div>

      {/* Header Row: Overview + Range Filter */}
      <div className="headerRow">
        <h3>Overview</h3>
        <div className="range">
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="all">All time</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="cards">
        <StatCard title="Students" value={overview.students} big />
        <StatCard title="Average Score\nAssignment" value={overview.avgAssign + "%"} />
        <StatCard title="Average Score\nQuiz" value={overview.avgQuiz + "%"} />
        <StatCard title="Attendance" value={overview.avgAttendance + "%"} />
        <StatCard title={`Assignments\nSubmitted`} value={overview.submit + "%"} />
      </div>

      {/* Student Progress */}
      <h3 className="sectionTitle">Student Progress</h3>

      <div className="tableWrap">
        <table className="table">
          <colgroup>
            <col style={{ width: "34%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "16%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Name</th>
              <th>Attendance</th>
              <th><div className="th2"><span>Assignment</span><small>Matrix</small></div></th>
              <th><div className="th2"><span>Quiz</span><small>Matrix</small></div></th>
              <th>Avg %</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="nameCell">
                    <span className="avatar" aria-hidden>{s.avatar}</span>
                    <span className="name">{s.name}</span>
                  </div>
                </td>
                <td className="num">{fmtPct(s.attendance)}</td>
                <td className="num">{fmtPct(s.assignment)}</td>
                <td className="num">{fmtPct(s.quiz)}</td>
                <td className="num strong">{fmtPct(s.avg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ลบส่วน PDF Preview ออก */}
    </div>
  );
}

function StatCard({ title, value, big = false }) {
  return (
    <div className={"card" + (big ? " big" : "")}>
      <div className="cardTitle">
        {title.split("\n").map((t, i) => <span key={i}>{t}</span>)}
      </div>
      <div className="cardValue">{value}</div>
    </div>
  );
}

function fmtPct(n) { return (n ?? 0) + "%"; }

// Generate consistent emoji from string (like user ID)
function getEmojiFromString(str) {
  const emojis = ['🟣', '🟦', '🟢', '🟡', '🟠', '🔴', '⭐', '💙', '💚', '💛', '🌟', '✨'];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return emojis[Math.abs(hash) % emojis.length];
}

function Style() {
  return (
    <style>{`
      :root{
        --bg:#97B5F5;
        --panel:#A9C0FA;
        --card:#FFFFFF;
        --ink:#1c2540;
        --muted:#6e7aa6;
        --ring:#cfe0ff;
        --tableBorder:#a8bff8;
        --radius:18px;
      }
      *{box-sizing:border-box}
      .wrap{min-height:100dvh;background:var(--bg);padding:28px 30px 60px;font-family:Inter,system-ui,Segoe UI,Arial,Helvetica,sans-serif;color:#fff}

      /* Topbar */
      .topbar{display:grid;grid-template-columns:auto 1fr auto;align-items:center;margin-bottom:18px;gap:12px}
      .btnBack{background:#e2e8ff;border:0;color:#1f2a55;font-weight:700;padding:10px 14px;border-radius:12px;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.06);transition:all 0.2s ease;position:relative}
      .btnBack:hover{background:#d1dcff;transform:translateY(-1px);box-shadow:0 3px 0 rgba(0,0,0,.1)}
      .btnBack:active{transform:translateY(0);box-shadow:0 1px 0 rgba(0,0,0,.06)}
      .title{margin:0;text-align:center;color:#f7fbff}
      .btnDownload{background:#1f2a55;color:#fff;border:0;text-decoration:none;padding:10px 14px;border-radius:12px;font-weight:700;box-shadow:0 2px 0 rgba(0,0,0,.2);transition:all 0.2s ease}
      .btnDownload:hover{opacity:.95;transform:translateY(-1px)}
      .btnDownload:active{transform:translateY(0)}
      .btnDownload:disabled{opacity:.6;cursor:not-allowed}

      /* Header row */
      .headerRow{display:flex;align-items:center;justify-content:space-between;margin:12px 0 8px}
      h3{margin:0;color:#f7fbff}
      .range select{appearance:none;background:#cfe0ff;border:0;color:#27406d;padding:10px 14px;border-radius:14px;font-weight:600;min-width:150px}

      /* Cards */
      .cards{display:grid;grid-template-columns:repeat(5, minmax(0,1fr));gap:16px;margin:10px 0 28px}
      .card{background:var(--card);color:#27406d;border-radius:20px;padding:14px 18px;box-shadow:0 4px 0 rgba(0,0,0,.05)}
      .card.big{display:flex;flex-direction:column;align-items:center;justify-content:center}
      .cardTitle{font-size:12px;line-height:1.15;color:#6a7aa6;display:flex;gap:4px;flex-direction:column}
      .cardValue{font-size:28px;font-weight:800;margin-top:6px}
      .card.big .cardValue{font-size:34px}

      .sectionTitle{margin:6px 0 10px;font-size:16px;color:#f7fbff}

      /* Table */
      .tableWrap{background:#96b4f4;border-radius:22px;padding:14px;border:1.5px solid var(--tableBorder)}
      table{width:100%;border-collapse:separate;border-spacing:0 0}
      thead th{background:#b8ccfb;color:#27406d;text-align:left;font-size:14px;font-weight:700;padding:16px 18px;border-top-left-radius:14px;border-top-right-radius:14px}
      thead th + th{border-left:2px solid var(--tableBorder)}
      tbody tr{background:#e9f0ff}
      tbody td{padding:18px;border-top:2px solid var(--tableBorder);border-bottom:2px solid var(--tableBorder);color:#27406d}
      tbody td + td{border-left:2px solid var(--tableBorder)}
      tbody tr:first-child td{border-top-left-radius:16px;border-top-right-radius:16px}
      tbody tr:last-child td{border-bottom-left-radius:16px;border-bottom-right-radius:16px}
      .nameCell{display:flex;align-items:center;gap:12px}
      .avatar{width:36px;height:36px;display:grid;place-items:center;background:#ffdff0;border-radius:50%;font-size:18px}
      .name{font-weight:600}
      .num{font-weight:600;text-align:center}
      .strong{font-weight:800}

      /* Responsive */
      @media (max-width:1100px){
        .cards{grid-template-columns:repeat(2, minmax(0,1fr))}
      }
      @media (max-width:720px){
        .tableWrap{padding:8px}
        thead{display:none}
        table, tbody, tr, td{display:block;width:100%}
        tbody tr{margin-bottom:12px;border-radius:16px;overflow:hidden}
        tbody td{display:flex;justify-content:space-between;align-items:center;padding:12px 14px}
        tbody td::before{content:attr(data-label);font-weight:700;color:#5a6a99}
        .topbar{grid-template-columns:1fr auto;grid-auto-flow:row}
        .title{order:3;text-align:left;margin-top:6px}
      }
    `}</style>
  );
}
