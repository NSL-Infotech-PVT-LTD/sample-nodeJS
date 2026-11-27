const { body } = require('express-validator');

// Validation for sending to single device
const sendToDeviceValidation = [
  body('token')
    .notEmpty()
    .withMessage('FCM token is required')
    .isString()
    .withMessage('FCM token must be a string')
    .isLength({ min: 1 })
    .withMessage('FCM token cannot be empty'),
  
  body('notification')
    .isObject()
    .withMessage('Notification must be an object'),
  
  body('notification.title')
    .notEmpty()
    .withMessage('Notification title is required')
    .isString()
    .withMessage('Notification title must be a string')
    .isLength({ min: 1, max: 100 })
    .withMessage('Notification title must be between 1 and 100 characters'),
  
  body('notification.body')
    .notEmpty()
    .withMessage('Notification body is required')
    .isString()
    .withMessage('Notification body must be a string')
    .isLength({ min: 1, max: 500 })
    .withMessage('Notification body must be between 1 and 500 characters'),
  
  body('notification.imageUrl')
    .optional()
    .isURL()
    .withMessage('Image URL must be a valid URL'),
  
  body('data')
    .optional()
    .isObject()
    .withMessage('Data must be an object')
];

// Validation for sending to multiple devices
const sendToMultipleDevicesValidation = [
  body('tokens')
    .isArray({ min: 1 })
    .withMessage('Tokens must be a non-empty array')
    .custom((tokens) => {
      if (!tokens.every(token => typeof token === 'string' && token.length > 0)) {
        throw new Error('All tokens must be non-empty strings');
      }
      return true;
    }),
  
  body('notification')
    .isObject()
    .withMessage('Notification must be an object'),
  
  body('notification.title')
    .notEmpty()
    .withMessage('Notification title is required')
    .isString()
    .withMessage('Notification title must be a string')
    .isLength({ min: 1, max: 100 })
    .withMessage('Notification title must be between 1 and 100 characters'),
  
  body('notification.body')
    .notEmpty()
    .withMessage('Notification body is required')
    .isString()
    .withMessage('Notification body must be a string')
    .isLength({ min: 1, max: 500 })
    .withMessage('Notification body must be between 1 and 500 characters'),
  
  body('notification.imageUrl')
    .optional()
    .isURL()
    .withMessage('Image URL must be a valid URL'),
  
  body('data')
    .optional()
    .isObject()
    .withMessage('Data must be an object')
];

// Validation for sending to topic
const sendToTopicValidation = [
  body('topic')
    .notEmpty()
    .withMessage('Topic is required')
    .isString()
    .withMessage('Topic must be a string')
    .matches(/^[a-zA-Z0-9-_.~%]+$/)
    .withMessage('Topic can only contain letters, numbers, and -_.~% characters'),
  
  body('notification')
    .isObject()
    .withMessage('Notification must be an object'),
  
  body('notification.title')
    .notEmpty()
    .withMessage('Notification title is required')
    .isString()
    .withMessage('Notification title must be a string')
    .isLength({ min: 1, max: 100 })
    .withMessage('Notification title must be between 1 and 100 characters'),
  
  body('notification.body')
    .notEmpty()
    .withMessage('Notification body is required')
    .isString()
    .withMessage('Notification body must be a string')
    .isLength({ min: 1, max: 500 })
    .withMessage('Notification body must be between 1 and 500 characters'),
  
  body('notification.imageUrl')
    .optional()
    .isURL()
    .withMessage('Image URL must be a valid URL'),
  
  body('data')
    .optional()
    .isObject()
    .withMessage('Data must be an object')
];

// Validation for topic subscription
const topicSubscriptionValidation = [
  body('tokens')
    .isArray({ min: 1 })
    .withMessage('Tokens must be a non-empty array')
    .custom((tokens) => {
      if (!tokens.every(token => typeof token === 'string' && token.length > 0)) {
        throw new Error('All tokens must be non-empty strings');
      }
      return true;
    }),
  
  body('topic')
    .notEmpty()
    .withMessage('Topic is required')
    .isString()
    .withMessage('Topic must be a string')
    .matches(/^[a-zA-Z0-9-_.~%]+$/)
    .withMessage('Topic can only contain letters, numbers, and -_.~% characters')
];

// Validation for token validation
const validateTokenValidation = [
  body('token')
    .notEmpty()
    .withMessage('FCM token is required')
    .isString()
    .withMessage('FCM token must be a string')
    .isLength({ min: 1 })
    .withMessage('FCM token cannot be empty')
];

// Validation for test notification
const testNotificationValidation = [
  body('token')
    .notEmpty()
    .withMessage('FCM token is required')
    .isString()
    .withMessage('FCM token must be a string')
    .isLength({ min: 1 })
    .withMessage('FCM token cannot be empty')
];

module.exports = {
  sendToDeviceValidation,
  sendToMultipleDevicesValidation,
  sendToTopicValidation,
  topicSubscriptionValidation,
  validateTokenValidation,
  testNotificationValidation
};
