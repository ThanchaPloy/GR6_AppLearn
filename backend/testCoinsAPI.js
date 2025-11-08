import fetch from 'node-fetch';

async function testCoinsAPI() {
  console.log('🪙 Testing Coins API...');
  
  const baseUrl = 'http://localhost:3002/api';
  
  try {
    // Test health endpoint
    console.log('\n1. Testing health endpoint...');
    const healthResponse = await fetch(`${baseUrl}/health`);
    const healthData = await healthResponse.json();
    console.log('Health:', healthData);
    
    // Test user coins
    const userId = '9m6z9vhzj8oxr0r'; // ใช้ user ID ที่มีอยู่
    console.log(`\n2. Testing user coins for user ${userId}...`);
    const userCoinsResponse = await fetch(`${baseUrl}/coins/user/${userId}/coins`);
    
    if (userCoinsResponse.ok) {
      const userCoinsData = await userCoinsResponse.json();
      console.log('User coins data:', JSON.stringify({
        userInfo: userCoinsData.userInfo,
        totalCoins: userCoinsData.stats.totalCoins,
        totalPoints: userCoinsData.stats.totalPoints,
        totalAssignments: userCoinsData.stats.totalAssignments,
        bySourceType: userCoinsData.stats.bySourceType,
        recentCount: userCoinsData.stats.recentEarnings.length
      }, null, 2));
    } else {
      const errorText = await userCoinsResponse.text();
      console.log('User coins error:', userCoinsResponse.status, errorText);
    }
    
    // Test leaderboard
    console.log('\n3. Testing leaderboard...');
    const leaderboardResponse = await fetch(`${baseUrl}/coins/leaderboard?limit=5`);
    
    if (leaderboardResponse.ok) {
      const leaderboardData = await leaderboardResponse.json();
      console.log('Leaderboard (top 5):', leaderboardData.leaderboard);
    } else {
      const errorText = await leaderboardResponse.text();
      console.log('Leaderboard error:', leaderboardResponse.status, errorText);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error.message);
  }
}

testCoinsAPI();