import React, { useState, useEffect } from 'react';
import './StudentPoints.css';

const StudentPoints = ({ studentId, classId }) => {
  const [pointsData, setPointsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3002/api';

  useEffect(() => {
    fetchStudentPoints();
  }, [studentId, classId]);

  const fetchStudentPoints = async () => {
    try {
      setLoading(true);
      setError(null);

      let url = `${API_BASE}/points/student-points/${studentId}`;
      if (classId) {
        url += `?classId=${classId}`;
      }

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch points: ${response.status}`);
      }

      const data = await response.json();
      setPointsData(data);
    } catch (err) {
      console.error('Error fetching student points:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="student-points-container">
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>กำลังโหลดคะแนน...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="student-points-container">
        <div className="error">
          <h3>เกิดข้อผิดพลาด</h3>
          <p>{error}</p>
          <button onClick={fetchStudentPoints} className="retry-btn">
            ลองอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  if (!pointsData || !pointsData.stats) {
    return (
      <div className="student-points-container">
        <div className="no-data">
          <h3>ไม่มีข้อมูลคะแนน</h3>
          <p>ยังไม่มีคะแนนสำหรับนักเรียนนี้</p>
        </div>
      </div>
    );
  }

  const { stats, allPoints } = pointsData;

  return (
    <div className="student-points-container">
      {/* สรุปคะแนนรวม */}
      <div className="points-summary">
        <h2>สรุปคะแนน</h2>
        <div className="summary-cards">
          <div className="summary-card total-points">
            <div className="card-header">
              <h3>คะแนนรวม</h3>
            </div>
            <div className="card-content">
              <div className="points-display">
                <span className="points">{stats.totalPoints.toLocaleString()}</span>
                <span className="max-points">/ {stats.totalMaxPoints.toLocaleString()}</span>
              </div>
              <div className="percentage">
                <span className={`percentage-value ${stats.averagePercentage >= 80 ? 'excellent' : 
                  stats.averagePercentage >= 70 ? 'good' : 
                  stats.averagePercentage >= 60 ? 'fair' : 'poor'}`}>
                  {stats.averagePercentage}%
                </span>
              </div>
            </div>
          </div>

          <div className="summary-card assignment-count">
            <div className="card-header">
              <h3>จำนวนงาน</h3>
            </div>
            <div className="card-content">
              <div className="counts">
                <div className="count-item">
                  <span className="count">{stats.assignmentCount}</span>
                  <span className="label">งาน</span>
                </div>
                <div className="count-item">
                  <span className="count">{stats.quizCount}</span>
                  <span className="label">แบบทดสอบ</span>
                </div>
              </div>
            </div>
          </div>

          {Object.keys(stats.bySourceType).length > 0 && (
            <div className="summary-card source-breakdown">
              <div className="card-header">
                <h3>แยกตามประเภท</h3>
              </div>
              <div className="card-content">
                <div className="source-types">
                  {Object.entries(stats.bySourceType).map(([sourceType, data]) => (
                    <div key={sourceType} className="source-type-item">
                      <span className="source-name">
                        {sourceType === 'assignment' ? 'งาน' : 
                         sourceType === 'quiz' ? 'แบบทดสอบ' : 
                         sourceType === 'participation' ? 'การมีส่วนร่วม' :
                         sourceType === 'bonus' ? 'คะแนนพิเศษ' : sourceType}
                      </span>
                      <span className="source-points">
                        {data.totalPoints}/{data.totalMaxPoints}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* แยกตามวิชา */}
        {Object.keys(stats.byClass).length > 1 && (
          <div className="class-breakdown">
            <h3>คะแนนแยกตามวิชา</h3>
            <div className="class-cards">
              {Object.entries(stats.byClass).map(([className, data]) => (
                <div key={className} className="class-card">
                  <div className="class-name">{className}</div>
                  <div className="class-points">
                    <span className="points">{data.totalPoints}</span>
                    <span className="max-points">/ {data.totalMaxPoints}</span>
                  </div>
                  <div className="class-percentage">
                    <span className={`percentage ${data.percentage >= 80 ? 'excellent' : 
                      data.percentage >= 70 ? 'good' : 
                      data.percentage >= 60 ? 'fair' : 'poor'}`}>
                      {data.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* รายการคะแนนล่าสุด */}
      {stats.recentPoints && stats.recentPoints.length > 0 && (
        <div className="recent-points">
          <h3>คะแนนล่าสุด</h3>
          <div className="points-list">
            {stats.recentPoints.map((point, index) => (
              <div key={point.id || index} className="point-item">
                <div className="point-info">
                  <div className="point-title">
                    {point.assignment || point.quiz || point.description}
                  </div>
                  <div className="point-details">
                    <span className="point-class">{point.class}</span>
                    <span className="point-date">
                      {new Date(point.earnedDate).toLocaleDateString('th-TH')}
                    </span>
                  </div>
                </div>
                <div className="point-score">
                  <span className="points">{point.points}</span>
                  <span className="max-points">/{point.maxPoints}</span>
                  <span className={`percentage ${point.percentage >= 80 ? 'excellent' : 
                    point.percentage >= 70 ? 'good' : 
                    point.percentage >= 60 ? 'fair' : 'poor'}`}>
                    {point.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ปุ่มรีเฟรช */}
      <div className="actions">
        <button onClick={fetchStudentPoints} className="refresh-btn">
          🔄 รีเฟรชข้อมูล
        </button>
      </div>
    </div>
  );
};

export default StudentPoints;