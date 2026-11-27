const express = require('express');
const router = express.Router();
const pushNotificationController = require('../../controller/user/pushNotification');
const {
  sendToDeviceValidation,
  sendToMultipleDevicesValidation,
  sendToTopicValidation,
  topicSubscriptionValidation,
  validateTokenValidation,
  testNotificationValidation
} = require('../../config/services/pushNotificationValidations');

/**
 * @route POST /user/push-notification/send-to-device
 * @desc Send push notification to a single device
 * @access Public (for testing)
 */
router.post('/send-to-device', sendToDeviceValidation, pushNotificationController.sendToDevice);

/**
 * @route POST /user/push-notification/send-to-multiple-devices
 * @desc Send push notification to multiple devices
 * @access Public (for testing)
 */
router.post('/send-to-multiple-devices', sendToMultipleDevicesValidation, pushNotificationController.sendToMultipleDevices);

/**
 * @route POST /user/push-notification/send-to-topic
 * @desc Send push notification to a topic
 * @access Public (for testing)
 */
router.post('/send-to-topic', sendToTopicValidation, pushNotificationController.sendToTopic);

/**
 * @route POST /user/push-notification/subscribe-to-topic
 * @desc Subscribe tokens to a topic
 * @access Public (for testing)
 */
router.post('/subscribe-to-topic', topicSubscriptionValidation, pushNotificationController.subscribeToTopic);

/**
 * @route POST /user/push-notification/unsubscribe-from-topic
 * @desc Unsubscribe tokens from a topic
 * @access Public (for testing)
 */
router.post('/unsubscribe-from-topic', topicSubscriptionValidation, pushNotificationController.unsubscribeFromTopic);

/**
 * @route POST /user/push-notification/validate-token
 * @desc Validate FCM token
 * @access Public (for testing)
 */
router.post('/validate-token', validateTokenValidation, pushNotificationController.validateToken);

/**
 * @route POST /user/push-notification/test
 * @desc Send a test notification with sample data
 * @access Public (for testing)
 */
router.post('/test', testNotificationValidation, pushNotificationController.testNotification);

/**
 * @route GET /user/push-notification/diagnostics
 * @desc Get Firebase configuration diagnostics
 * @access Public (for testing)
 */
router.get('/diagnostics', pushNotificationController.getDiagnostics);

/**
 * @route GET /user/push-notification/info
 * @desc Get information about the push notification API
 * @access Public
 */
router.get('/info', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'RentNDeliver Push Notification API',
    version: '1.0.0',
    endpoints: {
      'POST /send-to-device': 'Send notification to a single device',
      'POST /send-to-multiple-devices': 'Send notification to multiple devices',
      'POST /send-to-topic': 'Send notification to a topic',
      'POST /subscribe-to-topic': 'Subscribe tokens to a topic',
      'POST /unsubscribe-from-topic': 'Unsubscribe tokens from a topic',
      'POST /validate-token': 'Validate FCM token',
      'POST /test': 'Send test notification with sample data',
      'GET /diagnostics': 'Get Firebase configuration diagnostics',
      'GET /info': 'Get API information'
    },
    sampleRequest: {
      sendToDevice: {
        token: 'your-fcm-token-here',
        notification: {
          title: 'Test Notification',
          body: 'This is a test message',
          imageUrl: 'https://example.com/image.png' // optional
        },
        data: {
          type: 'test',
          action: 'open_app'
        }
      }
    }
  });
});

module.exports = router;
