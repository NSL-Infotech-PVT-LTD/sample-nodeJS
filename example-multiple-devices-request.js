// Example of how to call the sendToMultipleDevices endpoint

const axios = require('axios');

// Example request data
const requestData = {
  tokens: [
    "fcm-token-user-1-abc123",
    "fcm-token-user-2-def456", 
    "fcm-token-user-3-ghi789",
    "fcm-token-user-4-jkl012"
  ],
  notification: {
    title: "New Message from RentNDeliver",
    body: "You have received a new delivery request!",
    imageUrl: "https://via.placeholder.com/300x200.png?text=Delivery+Request"
  },
  data: {
    type: "delivery_request",
    action: "open_delivery_details",
    requestId: "req_12345",
    senderId: "user_67890",
    timestamp: new Date().toISOString()
  },
  // Optional: Action to save as notification type in database
  action: "delivery_request",
  // Optional: User ID to associate with the saved notification
  user_id: 123
};

// Make the API call
async function sendToMultipleDevices() {
  try {
    const response = await axios.post(
      'http://localhost:3001/user/push-notification/send-to-multiple-devices',
      requestData,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ Success:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
    return error.response?.data;
  }
}

// Example with cURL command
console.log(`
📋 cURL Example:
curl -X POST http://localhost:3001/user/push-notification/send-to-multiple-devices \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(requestData, null, 2)}'
`);

// Run the example
sendToMultipleDevices();
