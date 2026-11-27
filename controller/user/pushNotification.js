const firebaseService = require('../../config/services/firebaseService');
const { body, validationResult } = require('express-validator');
const moment = require('moment-timezone');
class PushNotificationController {
  /**
   * Send push notification to a single device
   */
  async sendToDevice(req, res) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { token, notification, data } = req.body;

      const result = await firebaseService.sendToDevice(token, notification, data);

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Push notification sent successfully',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to send push notification',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in sendToDevice:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Send push notification to multiple devices
   */
  async sendToMultipleDevices(req, res) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { tokens, notification, data, action, user_id } = req.body;

      const result = await firebaseService.sendToMultipleDevices(tokens, notification, data, action, user_id);

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Push notifications sent successfully',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to send push notifications',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in sendToMultipleDevices:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Send push notification to a topic
   */
  async sendToTopic(req, res) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { topic, notification, data } = req.body;

      const result = await firebaseService.sendToTopic(topic, notification, data);

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Push notification sent to topic successfully',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to send push notification to topic',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in sendToTopic:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Subscribe tokens to a topic
   */
  async subscribeToTopic(req, res) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { tokens, topic } = req.body;

      const result = await firebaseService.subscribeToTopic(tokens, topic);

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Successfully subscribed to topic',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to subscribe to topic',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in subscribeToTopic:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Unsubscribe tokens from a topic
   */
  async unsubscribeFromTopic(req, res) {
    try {
      // Check for validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { tokens, topic } = req.body;

      const result = await firebaseService.unsubscribeFromTopic(tokens, topic);

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Successfully unsubscribed from topic',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to unsubscribe from topic',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in unsubscribeFromTopic:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Validate FCM token
   */
  async validateToken(req, res) {
    try {
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Token is required'
        });
      }

      const result = await firebaseService.validateToken(token);

      if (result.valid) {
        return res.status(200).json({
          success: true,
          message: 'Token is valid',
          data: result
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Token is invalid',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in validateToken:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Test endpoint with sample data
   */
  async testNotification(req, res) {
    try {
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Token is required for testing'
        });
      }

      // Sample notification data
      const notification = {
        title: 'Test Notification',
        body: 'This is a test push notification from RentNDeliver API',
        imageUrl: 'https://via.placeholder.com/300x200.png?text=Test+Image'
      };

      const data = {
        type: 'test',
        // timestamp: new Date().toISOString(),
        timestamp: moment().tz('Asia/Kolkata').format(),
        action: 'test_notification'
      };

      // const result = await firebaseService.sendToDevice(token, notification, data);
      const result = await firebaseService.sendToMultipleDevices(token, notification, data, 'test_notification', '12');

      if (result.success) {
        return res.status(200).json({
          success: true,
          message: 'Test notification sent successfully',
          data: {
            messageId: result.messageId,
            notification: notification,
            data: data
          }
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'Failed to send test notification',
          error: result.error,
          code: result.code
        });
      }
    } catch (error) {
      console.error('Error in testNotification:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }

  /**
   * Get Firebase configuration diagnostics
   */
  async getDiagnostics(req, res) {
    try {
      const diagnostics = firebaseService.getConfigurationDiagnostics();
      
      return res.status(200).json({
        success: true,
        message: 'Firebase configuration diagnostics',
        data: diagnostics
      });
    } catch (error) {
      console.error('Error in getDiagnostics:', error);
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message
      });
    }
  }
}

module.exports = new PushNotificationController();
