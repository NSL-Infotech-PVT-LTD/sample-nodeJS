const io = require('socket.io-client');

// Test socket connection
function testSocketConnection() {
  console.log('🧪 Testing Socket Connection...');
  
  // You can test with different token sources
  const testToken = 'YOUR_JWT_TOKEN_HERE'; // Replace with actual token
  
  // Test 1: Using auth object
  console.log('\n📡 Test 1: Connecting with auth.token...');
  const socket1 = io('http://localhost:3000', {
    auth: {
      token: testToken
    }
  });
  
  socket1.on('connect', () => {
    console.log('✅ Socket 1 connected successfully!');
    console.log('Socket ID:', socket1.id);
  });
  
  socket1.on('connected', (data) => {
    console.log('🎉 Received connected event:', data);
  });
  
  socket1.on('error', (error) => {
    console.log('❌ Socket 1 error:', error);
  });
  
  socket1.on('disconnect', (reason) => {
    console.log('🔌 Socket 1 disconnected:', reason);
  });
  
  // Test 2: Using query parameter
  console.log('\n📡 Test 2: Connecting with query.token...');
  const socket2 = io('http://localhost:3000?token=' + testToken);
  
  socket2.on('connect', () => {
    console.log('✅ Socket 2 connected successfully!');
    console.log('Socket ID:', socket2.id);
  });
  
  socket2.on('connected', (data) => {
    console.log('🎉 Received connected event:', data);
  });
  
  socket2.on('error', (error) => {
    console.log('❌ Socket 2 error:', error);
  });
  
  socket2.on('disconnect', (reason) => {
    console.log('🔌 Socket 2 disconnected:', reason);
  });
  
  // Test 3: Using headers (if supported by your client)
  console.log('\n📡 Test 3: Connecting with headers...');
  const socket3 = io('http://localhost:3000', {
    extraHeaders: {
      'Authorization': 'Bearer ' + testToken
    }
  });
  
  socket3.on('connect', () => {
    console.log('✅ Socket 3 connected successfully!');
    console.log('Socket ID:', socket3.id);
  });
  
  socket3.on('connected', (data) => {
    console.log('🎉 Received connected event:', data);
  });
  
  socket3.on('error', (error) => {
    console.log('❌ Socket 3 error:', error);
  });
  
  socket3.on('disconnect', (reason) => {
    console.log('🔌 Socket 3 disconnected:', reason);
  });
  
  // Cleanup after 10 seconds
  setTimeout(() => {
    console.log('\n🧹 Cleaning up test sockets...');
    socket1.disconnect();
    socket2.disconnect();
    socket3.disconnect();
    process.exit(0);
  }, 10000);
}

// Test without token (should fail)
function testSocketConnectionWithoutToken() {
  console.log('\n🧪 Testing Socket Connection WITHOUT Token...');
  
  const socket = io('http://localhost:3000');
  
  socket.on('connect', () => {
    console.log('❌ Socket connected without token (this should not happen)');
  });
  
  socket.on('error', (error) => {
    console.log('✅ Expected error received:', error);
  });
  
  socket.on('disconnect', (reason) => {
    console.log('🔌 Socket disconnected as expected:', reason);
  });
  
  // Cleanup after 5 seconds
  setTimeout(() => {
    console.log('🧹 Cleaning up test socket...');
    socket.disconnect();
  }, 5000);
}

// Run tests
if (require.main === module) {
  console.log('🚀 Starting Socket Connection Tests...');
  console.log('Make sure your server is running on http://localhost:3000');
  console.log('Update the testToken variable with a valid JWT token\n');
  
  // Test with token
  testSocketConnection();
  
  // Test without token after a delay
  setTimeout(() => {
    testSocketConnectionWithoutToken();
  }, 12000);
}

module.exports = { testSocketConnection, testSocketConnectionWithoutToken };
