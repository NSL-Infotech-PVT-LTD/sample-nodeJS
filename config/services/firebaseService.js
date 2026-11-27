const admin = require('firebase-admin');
const path = require('path');
const db = require('../../models');

// Initialize Firebase Admin SDK
let serviceAccount;

// Try to load from original JSON file first
serviceAccount = require('../rentndeliver-e3f52-firebase-adminsdk-fbsvc-29a513856f3.json');

// Fix private key formatting - replace escaped newlines with actual newlines
if (serviceAccount.private_key) {
  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
}


if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id
    });
    console.log('Firebase Admin SDK initialized successfully');
  } catch (error) {
    console.error('Error initializing Firebase Admin SDK:', error.message);
    throw error;
  }
}

class FirebaseService {
  constructor() {
    this.messaging = admin.messaging();
  }

  /**
   * Send push notification to a single device
   * @param {string} token - FCM token of the device
   * @param {Object} notification - Notification payload
   * @param {Object} data - Additional data payload
   * @param {string} action - Action type to save as notification type
   * @param {number} user_id - User ID to associate with notification (optional)
   * @returns {Promise<Object>} - Response from Firebase
   */
  async sendToDevice(token, notification, data = {}, action = null, user_id = null) {
    try {
      // Convert data values to strings (required by FCM)
      const stringData = {};
      for (const [key, value] of Object.entries(data)) {
        stringData[key] = String(value);
      }

      const message = {
        token: token,
        notification: {
          title: notification.title,
          body: notification.body,
          imageUrl: notification.imageUrl || undefined
        },
        data: stringData,
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            channelId: 'default',
            clickAction: 'FLUTTER_NOTIFICATION_CLICK'
          }
        },
        apns: {
          headers: {
            'apns-priority': '10',
            'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600) // 1 hour from now
          },
          payload: {
            aps: {
              alert: {
                title: notification.title,
                body: notification.body
              },
              sound: 'default',
              badge: 1,
              'content-available': 1,
              'mutable-content': 1
            }
          }
        }
      };

      // Add image URL to APNs if provided
      if (notification.imageUrl) {
        message.apns.payload.aps['mutable-content'] = 1;
        message.apns.payload.imageUrl = notification.imageUrl;
      }

      const response = await this.messaging.send(message);
      console.log('Successfully sent message:', response);

      // Save notification to database if action is provided
      if (action) {
        try {
          await db.Notification.create({
            user_id: user_id,
            type: action,
            title: notification.title,
            body: notification.body,
            is_read: false
          });
          console.log(`Notification saved to database for action: ${action}`);
        } catch (dbError) {
          console.error('Error saving notification to database:', dbError.message);
        }
      }

      return {
        success: true,
        messageId: response,
        message: 'Notification sent successfully'
      };
    } catch (error) {
      console.error('Error sending message:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Send push notification to multiple devices
   * @param {Array} tokens - Array of FCM tokens
   * @param {Object} notification - Notification payload
   * @param {Object} data - Additional data payload
   * @param {string} action - Action type to save as notification type
   * @param {number} user_id - User ID to associate with notification (optional)
   * @returns {Promise<Object>} - Response from Firebase
   */
  // async sendToMultipleDevices(tokens, notification, data = {}, action = null, user_id = null) {
  //   try {
  //     const results = [];
  //     let successCount = 0;
  //     let failureCount = 0;

  //     // Convert data values to strings (required by FCM)
  //     const stringData = {};
  //     for (const [key, value] of Object.entries(data)) {
  //       stringData[key] = String(value);
  //     }

  //     // Send to each token individually
  //     for (const token of tokens) {
  //       try {
  //         const message = {
  //           token: token,
  //           notification: {
  //             title: notification.title,
  //             body: notification.body,
  //             imageUrl: notification.imageUrl || undefined
  //           },
  //           data: stringData,
  //           android: {
  //             priority: 'high',
  //             notification: {
  //               sound: 'default',
  //               channelId: 'default',
  //               clickAction: 'FLUTTER_NOTIFICATION_CLICK'
  //             }
  //           },
  //           apns: {
  //             headers: {
  //               'apns-priority': '10',
  //               'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600) // 1 hour from now
  //             },
  //             payload: {
  //               aps: {
  //                 alert: {
  //                   title: notification.title,
  //                   body: notification.body
  //                 },
  //                 sound: 'default',
  //                 badge: 1,
  //                 'content-available': 1,
  //                 'mutable-content': 1
  //               }
  //             }
  //           }
  //         };

  //         // Add image URL to APNs if provided
  //         if (notification.imageUrl) {
  //           message.apns.payload.aps['mutable-content'] = 1;
  //           message.apns.payload.imageUrl = notification.imageUrl;
  //         }

  //         const response = await this.messaging.send(message);
  //         results.push({
  //           token: token,
  //           success: true,
  //           messageId: response
  //         });
  //         successCount++;

  //         // // Save notification to database if action is provided
  //         // if (action) {
  //         //   try {
  //         //     await db.Notification.create({
  //         //       user_id: user_id,
  //         //       type: action,
  //         //       title: notification.title,
  //         //       body: notification.body,
  //         //       is_read: false
  //         //     });
  //         //     console.log(`Notification saved to database for action: ${action}`);
  //         //   } catch (dbError) {
  //         //     console.error('Error saving notification to database:', dbError.message);
  //         //   }
  //         // }
  //       } catch (error) {
  //         results.push({
  //           token: token,
  //           success: false,
  //           error: error.message,
  //           code: error.code
  //         });
  //         failureCount++;
  //       }
  //     }

  //     console.log(`Successfully sent to ${successCount} devices, failed: ${failureCount}`);

  //     return {
  //       success: true,
  //       successCount: successCount,
  //       failureCount: failureCount,
  //       responses: results,
  //       message: `Sent to ${successCount} devices successfully, ${failureCount} failed`
  //     };
  //   } catch (error) {
  //     console.error('Error sending messages:', error);
  //     return {
  //       success: false,
  //       error: error.message,
  //       code: error.code
  //     };
  //   }
  // }
  async sendToMultipleDevices(tokens, notification, data = {}, action = null, user_id = null) {
    try {
      const results = [];
      let successCount = 0;
      let failureCount = 0;

      // Convert data values to strings (required by FCM)
      const stringData = {};
      for (const [key, value] of Object.entries(data)) {
        stringData[key] = String(value);
      }

      // Send to each token individually
      for (const token of tokens) {
        try {
          const message = {
            token: token,
            notification: {
              title: notification.title,
              body: notification.body,
              imageUrl: notification.imageUrl || undefined
            },
            data: stringData,
            android: {
              priority: 'high',
              notification: {
                sound: 'default',
                channelId: 'default',
                clickAction: 'FLUTTER_NOTIFICATION_CLICK'
              }
            },
            apns: {
              headers: {
                'apns-priority': '10',
                'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600) // 1 hour from now
              },
              payload: {
                aps: {
                  alert: {
                    title: notification.title,
                    body: notification.body
                  },
                  sound: 'default',
                  badge: 1,
                  'content-available': 1,
                  'mutable-content': 1
                }
              }
            }
          };

          // Add image URL to APNs if provided
          if (notification.imageUrl) {
            message.apns.payload.aps['mutable-content'] = 1;
            message.apns.payload.imageUrl = notification.imageUrl;
          }

          const response = await this.messaging.send(message);
          results.push({
            token: token,
            success: true,
            messageId: response
          });
          successCount++;
        } catch (error) {
          results.push({
            token: token,
            success: false,
            error: error.message,
            code: error.code
          });
          failureCount++;
        }
      }

      // ✅ Save notification to DB only once, after sending
      if (action && user_id && successCount > 0) {
        try {
          await db.Notification.create({
            user_id: user_id,
            type: action,
            title: notification.title,
            body: notification.body,
            is_read: false
          });
          console.log(`Notification saved to database for action: ${action}`);
        } catch (dbError) {
          console.error('Error saving notification to database:', dbError.message);
        }
      }

      console.log(`Successfully sent to ${successCount} devices, failed: ${failureCount}`);

      return {
        success: true,
        successCount: successCount,
        failureCount: failureCount,
        responses: results,
        message: `Sent to ${successCount} devices successfully, ${failureCount} failed`
      };
    } catch (error) {
      console.error('Error sending messages:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Send push notification to a topic
   * @param {string} topic - Topic name
   * @param {Object} notification - Notification payload
   * @param {Object} data - Additional data payload
   * @param {string} action - Action type to save as notification type
   * @param {number} user_id - User ID to associate with notification (optional)
   * @returns {Promise<Object>} - Response from Firebase
   */
  async sendToTopic(topic, notification, data = {}, action = null, user_id = null) {
    try {
      // Convert data values to strings (required by FCM)
      const stringData = {};
      for (const [key, value] of Object.entries(data)) {
        stringData[key] = String(value);
      }

      const message = {
        topic: topic,
        notification: {
          title: notification.title,
          body: notification.body,
          imageUrl: notification.imageUrl || undefined
        },
        data: stringData,
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            channelId: 'default',
            clickAction: 'FLUTTER_NOTIFICATION_CLICK'
          }
        },
        apns: {
          headers: {
            'apns-priority': '10',
            'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600) // 1 hour from now
          },
          payload: {
            aps: {
              alert: {
                title: notification.title,
                body: notification.body
              },
              sound: 'default',
              badge: 1,
              'content-available': 1,
              'mutable-content': 1
            }
          }
        }
      };

      // Add image URL to APNs if provided
      if (notification.imageUrl) {
        message.apns.payload.aps['mutable-content'] = 1;
        message.apns.payload.imageUrl = notification.imageUrl;
      }

      const response = await this.messaging.send(message);
      console.log('Successfully sent message to topic:', response);

      // Save notification to database if action is provided
      if (action) {
        try {
          await db.Notification.create({
            user_id: user_id,
            type: action,
            title: notification.title,
            body: notification.body,
            is_read: false
          });
          console.log(`Notification saved to database for action: ${action}`);
        } catch (dbError) {
          console.error('Error saving notification to database:', dbError.message);
        }
      }

      return {
        success: true,
        messageId: response,
        message: `Notification sent to topic '${topic}' successfully`
      };
    } catch (error) {
      console.error('Error sending message to topic:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Subscribe tokens to a topic
   * @param {Array} tokens - Array of FCM tokens
   * @param {string} topic - Topic name
   * @returns {Promise<Object>} - Response from Firebase
   */
  async subscribeToTopic(tokens, topic) {
    try {
      const response = await this.messaging.subscribeToTopic(tokens, topic);
      console.log('Successfully subscribed to topic:', response);
      return {
        success: true,
        successCount: response.successCount,
        failureCount: response.failureCount,
        errors: response.errors,
        message: `Successfully subscribed ${response.successCount} tokens to topic '${topic}'`
      };
    } catch (error) {
      console.error('Error subscribing to topic:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Unsubscribe tokens from a topic
   * @param {Array} tokens - Array of FCM tokens
   * @param {string} topic - Topic name
   * @returns {Promise<Object>} - Response from Firebase
   */
  async unsubscribeFromTopic(tokens, topic) {
    try {
      const response = await this.messaging.unsubscribeFromTopic(tokens, topic);
      console.log('Successfully unsubscribed from topic:', response);
      return {
        success: true,
        successCount: response.successCount,
        failureCount: response.failureCount,
        errors: response.errors,
        message: `Successfully unsubscribed ${response.successCount} tokens from topic '${topic}'`
      };
    } catch (error) {
      console.error('Error unsubscribing from topic:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Validate FCM token
   * @param {string} token - FCM token to validate
   * @returns {Promise<Object>} - Validation result
   */
  async validateToken(token) {
    try {
      // Try to send a test message to validate the token
      const testMessage = {
        token: token,
        data: {
          test: 'validation'
        },
        apns: {
          headers: {
            'apns-priority': '10'
          },
          payload: {
            aps: {
              'content-available': 1
            }
          }
        }
      };

      await this.messaging.send(testMessage);
      return {
        valid: true,
        message: 'Token is valid'
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Get Firebase configuration diagnostics
   * @returns {Object} - Configuration status
   */
  getConfigurationDiagnostics() {
    try {
      const diagnostics = {
        firebaseInitialized: !!admin.apps.length,
        projectId: serviceAccount?.project_id || 'Not available',
        clientEmail: serviceAccount?.client_email || 'Not available',
        hasPrivateKey: !!serviceAccount?.private_key,
        privateKeyId: serviceAccount?.private_key_id || 'Not available',
        timestamp: new Date().toISOString()
      };

      // Check if APNs configuration is available
      if (admin.apps.length > 0) {
        try {
          const app = admin.app();
          diagnostics.appName = app.name;
          diagnostics.projectIdFromApp = app.options.projectId;
        } catch (error) {
          diagnostics.appError = error.message;
        }
      }

      return {
        success: true,
        diagnostics: diagnostics
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        diagnostics: {
          firebaseInitialized: false,
          error: error.message,
          timestamp: new Date().toISOString()
        }
      };
    }
  }
}

module.exports = new FirebaseService();
