// Simple socket connection test
const io = require('socket.io-client');

console.log('🧪 Socket Connection Test');
console.log('=========================\n');

// Test configuration
const SERVER_URL = 'http://localhost:3000'; // Change this to your server URL
const TEST_TOKEN = 'YOUR_JWT_TOKEN_HERE'; // Replace with actual token

function testSingleConnection() {
  console.log('📡 Testing single socket connection...');
  
  const socket = io(SERVER_URL, {
    auth: { token: TEST_TOKEN }
  });
  
  socket.on('connect', () => {
    console.log('✅ Connected successfully');
    console.log('🔗 Socket ID:', socket.id);
  });
  
  socket.on('connected', (data) => {
    console.log('🎉 Authentication successful:', data);
  });
  
  socket.on('error', (error) => {
    console.log('❌ Socket error:', error);
  });
  
  socket.on('disconnect', (reason) => {
    console.log('🔌 Disconnected:', reason);
  });
  
  // Test delivery events
  socket.on('delivery:new_request', (data) => {
    console.log('📦 Received delivery request:', {
      bid_id: data.bid_id,
      delivery_sender_id: data.delivery_sender_id,
      timestamp: new Date().toISOString()
    });
  });
  
  return socket;
}

function testMultipleConnections() {
  console.log('\n📡 Testing multiple socket connections (this should show duplicates)...');
  
  const sockets = [];
  
  // Create 3 connections (this will cause duplicates)
  for (let i = 0; i < 3; i++) {
    const socket = io(SERVER_URL, {
      auth: { token: TEST_TOKEN }
    });
    
    socket.on('connect', () => {
      console.log(`✅ Socket ${i + 1} connected: ${socket.id}`);
    });
    
    socket.on('delivery:new_request', (data) => {
      console.log(`📦 Socket ${i + 1} received delivery request:`, {
        bid_id: data.bid_id,
        delivery_sender_id: data.delivery_sender_id,
        socket_id: socket.id,
        timestamp: new Date().toISOString()
      });
    });
    
    sockets.push(socket);
  }
  
  return sockets;
}

function testAgentOnline() {
  console.log('\n🚚 Testing agent online status...');
  
  const socket = io(SERVER_URL, {
    auth: { token: TEST_TOKEN }
  });
  
  socket.on('connect', () => {
    console.log('✅ Agent socket connected');
    
    // Test agent online
    socket.emit('delivery:agent_online', { status: '1' }, (response) => {
      console.log('📤 Agent online response:', response);
    });
  });
  
  return socket;
}

// Main test function
async function runTests() {
  console.log('🚀 Starting socket tests...\n');
  
  if (TEST_TOKEN === 'YOUR_JWT_TOKEN_HERE') {
    console.log('❌ Please update TEST_TOKEN with a valid JWT token');
    console.log('   Edit this file and replace YOUR_JWT_TOKEN_HERE with your actual token\n');
    return;
  }
  
  try {
    // Test 1: Single connection
    const singleSocket = testSingleConnection();
    
    // Test 2: Multiple connections (to demonstrate duplicate issue)
    setTimeout(() => {
      const multipleSockets = testMultipleConnections();
      
      // Clean up multiple sockets after 10 seconds
      setTimeout(() => {
        console.log('\n🧹 Cleaning up multiple connections...');
        multipleSockets.forEach(socket => socket.disconnect());
      }, 10000);
    }, 5000);
    
    // Test 3: Agent online
    setTimeout(() => {
      const agentSocket = testAgentOnline();
      
      // Clean up agent socket after 5 seconds
      setTimeout(() => {
        console.log('\n🧹 Cleaning up agent socket...');
        agentSocket.disconnect();
      }, 5000);
    }, 15000);
    
    // Clean up single socket after 20 seconds
    setTimeout(() => {
      console.log('\n🧹 Cleaning up single socket...');
      singleSocket.disconnect();
      process.exit(0);
    }, 20000);
    
  } catch (error) {
    console.error('❌ Test error:', error);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests();
}

module.exports = {
  testSingleConnection,
  testMultipleConnections,
  testAgentOnline
};
