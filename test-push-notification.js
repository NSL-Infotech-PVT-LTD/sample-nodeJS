const axios = require('axios');

// Configuration
const BASE_URL = 'http://localhost:3001/user/push-notification';
const TEST_TOKEN = 'your-fcm-token-here'; // Replace with actual FCM token

// Test functions
async function testAPIInfo() {
  try {
    console.log('🔍 Testing API Info endpoint...');
    const response = await axios.get(`${BASE_URL}/info`);
    console.log('✅ API Info Response:', response.data);
    return true;
  } catch (error) {
    console.error('❌ API Info Error:', error.response?.data || error.message);
    return false;
  }
}

async function testTokenValidation() {
  try {
    console.log('🔍 Testing Token Validation...');
    const response = await axios.post(`${BASE_URL}/validate-token`, {
      token: TEST_TOKEN
    });
    console.log('✅ Token Validation Response:', response.data);
    return true;
  } catch (error) {
    console.error('❌ Token Validation Error:', error.response?.data || error.message);
    return false;
  }
}

async function testNotification() {
  try {
    console.log('🔍 Testing Push Notification...');
    const response = await axios.post(`${BASE_URL}/test`, {
      token: TEST_TOKEN
    });
    console.log('✅ Test Notification Response:', response.data);
    return true;
  } catch (error) {
    console.error('❌ Test Notification Error:', error.response?.data || error.message);
    return false;
  }
}

async function testCustomNotification() {
  try {
    console.log('🔍 Testing Custom Notification...');
    const response = await axios.post(`${BASE_URL}/send-to-device`, {
      token: TEST_TOKEN,
      notification: {
        title: 'Custom Test Notification',
        body: 'This is a custom test notification from the test script',
        imageUrl: 'https://via.placeholder.com/300x200.png?text=Custom+Test'
      },
      data: {
        type: 'custom_test',
        action: 'test_script',
        timestamp: new Date().toISOString()
      }
    });
    console.log('✅ Custom Notification Response:', response.data);
    return true;
  } catch (error) {
    console.error('❌ Custom Notification Error:', error.response?.data || error.message);
    return false;
  }
}

async function testTopicNotification() {
  try {
    console.log('🔍 Testing Topic Notification...');
    const response = await axios.post(`${BASE_URL}/send-to-topic`, {
      topic: 'test-topic',
      notification: {
        title: 'Topic Test Notification',
        body: 'This is a test notification sent to a topic',
        imageUrl: 'https://via.placeholder.com/300x200.png?text=Topic+Test'
      },
      data: {
        type: 'topic_test',
        action: 'topic_notification'
      }
    });
    console.log('✅ Topic Notification Response:', response.data);
    return true;
  } catch (error) {
    console.error('❌ Topic Notification Error:', error.response?.data || error.message);
    return false;
  }
}

// Main test function
async function runTests() {
  console.log('🚀 Starting Push Notification API Tests...\n');
  
  if (TEST_TOKEN === 'your-fcm-token-here') {
    console.log('⚠️  WARNING: Please replace TEST_TOKEN with an actual FCM token before running tests\n');
  }
  
  const tests = [
    { name: 'API Info', fn: testAPIInfo },
    { name: 'Token Validation', fn: testTokenValidation },
    { name: 'Test Notification', fn: testNotification },
    { name: 'Custom Notification', fn: testCustomNotification },
    { name: 'Topic Notification', fn: testTopicNotification }
  ];
  
  const results = [];
  
  for (const test of tests) {
    console.log(`\n--- ${test.name} ---`);
    const success = await test.fn();
    results.push({ name: test.name, success });
    
    // Wait 1 second between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Summary
  console.log('\n📊 Test Results Summary:');
  console.log('========================');
  results.forEach(result => {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${result.name}`);
  });
  
  const passed = results.filter(r => r.success).length;
  const total = results.length;
  console.log(`\n🎯 Overall: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 All tests passed! Your push notification API is working correctly.');
  } else {
    console.log('⚠️  Some tests failed. Check the error messages above for details.');
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = {
  testAPIInfo,
  testTokenValidation,
  testNotification,
  testCustomNotification,
  testTopicNotification,
  runTests
};
