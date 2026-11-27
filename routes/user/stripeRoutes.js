const express = require('express');
const router = express.Router();
const authMiddleware = require('../../middleware/authMiddleware');
const {
    createStripeAccount,
    createBookingPaymentIntents,
    cancelBookingPaymentIntents,
    captureBookingPayments,
    getPaymentIntentStatus,
    refundPayment,
    createStripeAccountManually,
    generateAccountLink,
    checkAccountStatus,
    handleStripeConnectReturn,
    handleStripeConnectError,
    handleStripeConnectSuccess,
    getStripeConnectUrl,
} = require('../../controller/user/stripeController');
const { handleStripeWebhook } = require('../../controller/user/stripeWebhookController');
const StripeService = require('../../config/services/stripeServices');
const { handleStripeConnectRedirect } = require('../../controller/user/auth');

// Create Stripe Connect account for verified user
router.post('/create-account', authMiddleware, createStripeAccount);

// Manual Stripe account creation
router.post('/create-account-manually', authMiddleware, createStripeAccountManually);

// Generate account link for completing Stripe Connect setup
router.post('/generate-account-link', authMiddleware, generateAccountLink);

// Check Stripe Connect account status
router.get('/account-status', authMiddleware, checkAccountStatus);

// Create payment intents for car booking
router.post('/create-payment-intents', authMiddleware, createBookingPaymentIntents);

// Cancel payment intents for a booking
router.post('/cancel-payment-intents', authMiddleware, cancelBookingPaymentIntents);

// Capture payment intents when trip is completed
router.post('/capture-payments', authMiddleware, captureBookingPayments);

// Get payment intent status
router.get('/payment-intent/:payment_intent_id/status', authMiddleware, getPaymentIntentStatus);

// Check payment intent capture eligibility
router.get('/payment-intent/:payment_intent_id/eligibility', authMiddleware, async (req, res) => {
    try {
        const { payment_intent_id } = req.params;
        const eligibility = await StripeService.checkCaptureEligibility(payment_intent_id);
        
        res.json({
            success: true,
            data: eligibility
        });
    } catch (error) {
        console.error('Error checking capture eligibility:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Refund a payment
router.post('/refund/:payment_intent_id', authMiddleware, refundPayment);

// Test webhook endpoint (for debugging)
router.get('/webhook-test', (req, res) => {
    res.json({
        message: 'Webhook endpoint is accessible',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// Stripe webhook endpoint (no auth required)
router.post('/webhook', handleStripeWebhook);

// Stripe Connet OAuth redirect endpoint
router.get('/connect-return', handleStripeConnectReturn);

// Stripe Connet OAuth error
router.get('/connect-error', handleStripeConnectError);

// Stripe Connet OAuth Success
router.get('/connect-success', handleStripeConnectSuccess);

// GET /connect/stripe/start
router.get("/connect-url", authMiddleware, getStripeConnectUrl);

module.exports = router; 