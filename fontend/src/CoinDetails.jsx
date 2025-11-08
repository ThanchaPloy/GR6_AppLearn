import React, { useState, useEffect } from 'react';
import './CoinDetails.css';
import apiFetch from './api';

const CoinDetails = ({ userId, isOpen, onClose }) => {
  const [coinsData, setCoinsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && userId) {
      fetchCoinDetails();
    }
  }, [isOpen, userId]);

  const fetchCoinDetails = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiFetch(`/coins/user/${userId}/coins`);
      if (!response.ok) {
        throw new Error(`Failed to fetch coin details: ${response.status}`);
      }

      const data = await response.json();
      setCoinsData(data);
    } catch (err) {
      console.error('Error fetching coin details:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="coin-details-overlay" onClick={onClose}>
      <div className="coin-details-modal" onClick={e => e.stopPropagation()}>
        <div className="coin-details-header">
          <h2>💰 รายละเอียดเหรียญของคุณ</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        {loading && (
          <div className="coin-details-loading">
            <div className="loading-spinner"></div>
            <p>กำลังโหลดข้อมูล...</p>
          </div>
        )}

        {error && (
          <div className="coin-details-error">
            <h3>เกิดข้อผิดพลาด</h3>
            <p>{error}</p>
            <button onClick={fetchCoinDetails} className="retry-btn">
              ลองอีกครั้ง
            </button>
          </div>
        )}

        {!loading && !error && coinsData && (
          <div className="coin-details-content">
            {/* สรุปเหรียญ */}
            <div className="coin-summary">
              <div className="total-coins">
                <span className="coins-amount">🪙 {coinsData.stats.totalCoins.toLocaleString()}</span>
                <span className="coins-label">เหรียญทั้งหมด</span>
              </div>
              <div className="coins-stats">
                <div className="stat-item">
                  <span className="stat-value">{coinsData.stats.totalAssignments}</span>
                  <span className="stat-label">งานที่ส่ง</span>
                </div>
                <div className="stat-item">
                  <span className="stat-value">{coinsData.stats.totalQuizzes}</span>
                  <span className="stat-label">แบบทดสอบ</span>
                </div>
              </div>
            </div>

            {/* แยกตาม Source Type */}
            {Object.keys(coinsData.stats.bySourceType).length > 0 && (
              <div className="coins-breakdown">
                <h3>เหรียญแยกตามประเภท</h3>
                <div className="source-types">
                  {Object.entries(coinsData.stats.bySourceType).map(([sourceType, data]) => (
                    <div key={sourceType} className="source-type-card">
                      <div className="source-icon">
                        {sourceType === 'assignment' ? '📝' : 
                         sourceType === 'quiz' ? '📊' : 
                         sourceType === 'bonus' ? '🎁' : 
                         sourceType === 'participation' ? '🙋‍♂️' : '⭐'}
                      </div>
                      <div className="source-info">
                        <div className="source-name">
                          {sourceType === 'assignment' ? 'งาน' : 
                           sourceType === 'quiz' ? 'แบบทดสอบ' : 
                           sourceType === 'bonus' ? 'คะแนนพิเศษ' :
                           sourceType === 'participation' ? 'การมีส่วนร่วม' : sourceType}
                        </div>
                        <div className="source-details">
                          {data.count} รายการ • {data.totalCoins.toLocaleString()} เหรียญ
                        </div>
                      </div>
                      <div className="source-coins">
                        🪙 {data.totalCoins.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* แยกตามวิชา */}
            {Object.keys(coinsData.stats.byClass).length > 1 && (
              <div className="coins-by-class">
                <h3>เหรียญแยกตามวิชา</h3>
                <div className="class-coins">
                  {Object.entries(coinsData.stats.byClass).map(([className, data]) => (
                    <div key={className} className="class-coin-card">
                      <div className="class-name">{className}</div>
                      <div className="class-coin-amount">🪙 {data.totalCoins.toLocaleString()}</div>
                      <div className="class-count">{data.count} รายการ</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* เหรียญที่ได้ล่าสุด */}
            {coinsData.stats.recentEarnings && coinsData.stats.recentEarnings.length > 0 && (
              <div className="recent-earnings">
                <h3>เหรียญที่ได้ล่าสุด</h3>
                <div className="earnings-list">
                  {coinsData.stats.recentEarnings.map((earning, index) => (
                    <div key={earning.id || index} className="earning-item">
                      <div className="earning-icon">
                        {earning.sourceType === 'assignment' ? '📝' : 
                         earning.sourceType === 'quiz' ? '📊' : 
                         earning.sourceType === 'bonus' ? '🎁' : '⭐'}
                      </div>
                      <div className="earning-info">
                        <div className="earning-title">
                          {earning.assignment || earning.quiz || earning.description}
                        </div>
                        <div className="earning-details">
                          <span className="earning-class">{earning.className}</span>
                          <span className="earning-date">
                            {new Date(earning.earnedDate).toLocaleDateString('th-TH')}
                          </span>
                        </div>
                      </div>
                      <div className="earning-coins">
                        +{earning.coins} 🪙
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ปุ่มรีเฟรช */}
            <div className="coin-details-actions">
              <button onClick={fetchCoinDetails} className="refresh-btn">
                🔄 รีเฟรชข้อมูล
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CoinDetails;