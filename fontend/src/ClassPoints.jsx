import React, { useState, useEffect } from 'react';
import './ClassPoints.css';

const ClassPoints = ({ classId, className }) => {
  const [studentsData, setStudentsData] = useState([]);
  const [classStats, setClassStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('totalPoints');
  const [sortOrder, setSortOrder] = useState('desc');

  const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3002/api';

  useEffect(() => {
    fetchClassPoints();
  }, [classId, sortBy, sortOrder]);

  const fetchClassPoints = async () => {
    try {
      setLoading(true);
      setError(null);

      const url = `${API_BASE}/points/class-points/${classId}?sortBy=${sortBy}&order=${sortOrder}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch class points: ${response.status}`);
      }

      const data = await response.json();
      setStudentsData(data.students || []);
      setClassStats(data.classStats || {});
    } catch (err) {
      console.error('Error fetching class points:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSortChange = (newSortBy) => {
    if (sortBy === newSortBy) {
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(newSortBy);
      setSortOrder('desc');
    }
  };

  const getSortIcon = (columnName) => {
    if (sortBy !== columnName) return '↕️';
    return sortOrder === 'desc' ? '🔽' : '🔼';
  };

  if (loading) {
    return (
      <div className="class-points-container">
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>กำลังโหลดข้อมูลคะแนนของคลาส...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="class-points-container">
        <div className="error">
          <h3>เกิดข้อผิดพลาด</h3>
          <p>{error}</p>
          <button onClick={fetchClassPoints} className="retry-btn">
            ลองอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="class-points-container">
      {/* Header */}
      <div className="class-header">
        <h1>{className || 'คลาส'} - คะแนนนักเรียน</h1>
        <div className="header-actions">
          <button onClick={fetchClassPoints} className="refresh-btn">
            🔄 รีเฟรช
          </button>
        </div>
      </div>

      {/* Class Statistics */}
      {classStats && (
        <div className="class-stats">
          <div className="stat-cards">
            <div className="stat-card">
              <div className="stat-value">{classStats.totalStudents}</div>
              <div className="stat-label">นักเรียนทั้งหมด</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{classStats.averagePoints?.toLocaleString()}</div>
              <div className="stat-label">คะแนนเฉลี่ย</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{classStats.averagePercentage}%</div>
              <div className="stat-label">เปอร์เซ็นต์เฉลี่ย</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{classStats.highestPoints?.toLocaleString()}</div>
              <div className="stat-label">คะแนนสูงสุด</div>
            </div>
          </div>
        </div>
      )}

      {/* Students Table */}
      {studentsData.length > 0 ? (
        <div className="students-table-container">
          <table className="students-table">
            <thead>
              <tr>
                <th className="rank-column">#</th>
                <th 
                  className={`sortable-header ${sortBy === 'name' ? 'active' : ''}`}
                  onClick={() => handleSortChange('name')}
                >
                  ชื่อนักเรียน {getSortIcon('name')}
                </th>
                <th 
                  className={`sortable-header ${sortBy === 'email' ? 'active' : ''}`}
                  onClick={() => handleSortChange('email')}
                >
                  อีเมล {getSortIcon('email')}
                </th>
                <th 
                  className={`sortable-header ${sortBy === 'totalPoints' ? 'active' : ''}`}
                  onClick={() => handleSortChange('totalPoints')}
                >
                  คะแนนรวม {getSortIcon('totalPoints')}
                </th>
                <th 
                  className={`sortable-header ${sortBy === 'percentage' ? 'active' : ''}`}
                  onClick={() => handleSortChange('percentage')}
                >
                  เปอร์เซ็นต์ {getSortIcon('percentage')}
                </th>
                <th>จำนวนงาน</th>
                <th>แบบทดสอบ</th>
              </tr>
            </thead>
            <tbody>
              {studentsData.map((studentData, index) => {
                const student = studentData.student;
                const fullName = `${student.firstName || ''} ${student.lastName || ''}`.trim() || student.email;
                
                return (
                  <tr key={student.id} className="student-row">
                    <td className="rank-cell">
                      <span className={`rank ${index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : ''}`}>
                        {index + 1}
                      </span>
                    </td>
                    <td className="name-cell">
                      <div className="student-info">
                        <div className="student-name">{fullName}</div>
                        {student.firstName && (
                          <div className="student-email-small">{student.email}</div>
                        )}
                      </div>
                    </td>
                    <td className="email-cell">{student.email}</td>
                    <td className="points-cell">
                      <div className="points-display">
                        <span className="points">{studentData.totalPoints.toLocaleString()}</span>
                        <span className="max-points">/ {studentData.totalMaxPoints.toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="percentage-cell">
                      <span className={`percentage-badge ${
                        studentData.percentage >= 80 ? 'excellent' : 
                        studentData.percentage >= 70 ? 'good' : 
                        studentData.percentage >= 60 ? 'fair' : 'poor'
                      }`}>
                        {studentData.percentage}%
                      </span>
                    </td>
                    <td className="count-cell">{studentData.assignmentCount}</td>
                    <td className="count-cell">{studentData.quizCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="no-students">
          <h3>ไม่มีข้อมูลคะแนน</h3>
          <p>ยังไม่มีนักเรียนที่ได้คะแนนในคลาสนี้</p>
        </div>
      )}

      {/* Points Distribution Chart (Simple) */}
      {studentsData.length > 0 && (
        <div className="points-distribution">
          <h3>การกระจายของคะแนน</h3>
          <div className="distribution-chart">
            {(() => {
              const ranges = [
                { label: '90-100%', min: 90, max: 100, color: '#27ae60' },
                { label: '80-89%', min: 80, max: 89, color: '#f39c12' },
                { label: '70-79%', min: 70, max: 79, color: '#e67e22' },
                { label: '60-69%', min: 60, max: 69, color: '#e74c3c' },
                { label: '0-59%', min: 0, max: 59, color: '#95a5a6' }
              ];

              return ranges.map(range => {
                const count = studentsData.filter(s => 
                  s.percentage >= range.min && s.percentage <= range.max
                ).length;
                const percentage = studentsData.length > 0 ? (count / studentsData.length) * 100 : 0;

                return (
                  <div key={range.label} className="distribution-bar">
                    <div className="distribution-label">{range.label}</div>
                    <div className="distribution-progress">
                      <div 
                        className="distribution-fill"
                        style={{ 
                          width: `${percentage}%`, 
                          backgroundColor: range.color 
                        }}
                      ></div>
                    </div>
                    <div className="distribution-count">{count} คน</div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassPoints;