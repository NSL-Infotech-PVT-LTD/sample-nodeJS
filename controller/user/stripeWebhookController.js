require('dotenv').config();

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { CarBooking, User } = require('../../models');

/**
 * Handle Stripe webhook events
 */
async function handleStripeWebhook(req, res) {
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    console.log('Webhook received:', {
        method: req.method,
        url: req.url,
        contentType: req.headers['content-type'],
        bodyType: typeof req.body,
        bodyLength: req.body ? req.body.length : 0,
        hasSignature: !!sig,
        hasEndpointSecret: !!endpointSecret
    });

    if (!sig) {
        console.error('No Stripe signature found in headers');
        return errorResponse(res, 'No Stripe signature found', 400);
    }

    if (!endpointSecret) {
        console.error('No webhook secret configured');
        return errorResponse(res, 'Webhook secret not configured', 500);
    }

    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
        console.log('Webhook signature verified successfully');
    } catch (err) {
        console.error('Webhook signature verification failed:', err.message);
        console.error('Request body type:', typeof req.body);
        console.error('Request body length:', req.body ? req.body.length : 0);
        return errorResponse(res, 'Webhook signature verification failed', 400);
    }

    try {
        // console.log('Processing webhook event:', event.type);
        
        console.log('Processing webhook event data test:', event);

        // Handle the event
        switch (event.type) {
            case 'payment_intent.succeeded':
                await handlePaymentIntentSucceeded(event.data.object);
                break;
            case 'payment_intent.payment_failed':
                await handlePaymentIntentFailed(event.data.object);
                break;
            case 'payment_intent.canceled':
                await handlePaymentIntentCanceled(event.data.object);
                break;
            case 'account.updated':
                await handleAccountUpdated(event.data.object);
                break;
            case 'transfer.created':
                await handleTransferCreated(event.data.object);
                break;
            case 'transfer.paid':
                await handleTransferPaid(event.data.object);
                break;
            case 'transfer.failed':
                await handleTransferFailed(event.data.object);
                break;
            case 'transfer.updated':
                await handleTransferUpdated(event.data.object);
                break;
            default:
                console.log(`Unhandled event type: ${event.type}`);
        }

        console.log('Webhook processed successfully');
        return successResponse(res, { received: true }, 200);
    } catch (error) {
        console.error('Error handling webhook:', error);
        return errorResponse(res, 'Webhook handling failed', 500);
    }
}

/**
 * Handle payment intent succeeded
 */
async function handlePaymentIntentSucceeded(paymentIntent) {
    const { booking_id, payment_type } = paymentIntent.metadata;

    if (!booking_id) {
        console.log('No booking Id in payment intent metadata');
        return;
    }

    const booking = await CarBooking.findByPk(booking_id);
    if (!booking) {
        console.log(`Booking not found: ${booking_id}`);
        return;
    }

    if (payment_type === 'rental') { 
        await booking.update({ rental_payment_status: paymentIntent.status });
    } else if (payment_type === 'security_deposit') {
        await booking.update({ security_payment_status: paymentIntent.status });
    } else if (payment_type === 'advance_rental') {
        await booking.update({ advance_rental_payment_status: paymentIntent.status });
    }

    console.log(`Payment intent ${paymentIntent.id} succeeded for booking ${booking_id}`);
}

/**
 * Handle payment intent failed
 */
async function handlePaymentIntentFailed(paymentIntent) {
    const { booking_id, payment_type } = paymentIntent.metadata;

    if (!booking_id) {
        console.log('No booking_id in payment intent metadata');
        return;
    }

    const booking = await CarBooking.findByPk(booking_id);
    if (!booking) {
        console.log(`Booking not found: ${booking_id}`);
        return;
    }

    if (payment_type === 'rental') {
        await booking.update({ rental_payment_status: paymentIntent.status });
    } else if (payment_type === 'security_deposit') {
        await booking.update({ security_payment_status: paymentIntent.status });
    } else if (payment_type === 'advance_rental') {
        await booking.update({ advance_rental_payment_status: paymentIntent.status });
    }

    console.log(`Payment intent ${paymentIntent.id} failed for booking ${booking_id}`);
}

/**
 * Handle payment intent canceled
 */
async function handlePaymentIntentCanceled(paymentIntent) {
    const { booking_id, payment_type } = paymentIntent.metadata;

    if (!booking_id) {
        console.log('No booking_id in payment intent metadata');
        return;
    }

    const booking = await CarBooking.findByPk(booking_id);
    if (!booking) {
        console.log(`Booking not found: ${booking_id}`);
        return;
    }

    if (payment_type === 'rental') {
        await booking.update({ rental_payment_status: paymentIntent.status });
    } else if (payment_type === 'security_deposit') {
        await booking.update({ security_payment_status: paymentIntent.status });
    } else if (payment_type === 'advance_rental') {
        await booking.update({ advance_rental_payment_status: paymentIntent.status });
    }

    console.log(`Payment intent ${paymentIntent.id} canceled for booking ${booking_id}`);
}

/**
 * Handle account updated
 */
async function handleAccountUpdated(account) {
    const user = await User.findOne({
        where: { stripe_customer_id: account.id }
    });

    if (!user) {
        console.log(`User not found for account: ${account.id}`);
        return;
    }

    let status = 'pending';
    if (account.charges_enabled && account.payouts_enabled) {
        status = 'active';
    } else if (account.requirements.disabled_reason) {
        status = 'restricted';
    }

    await user.update({ stripe_account_status: status });

    console.log(`Account ${account.id} status updated to: ${status}`);
}

/**
 * Handle transfer created
 */
async function handleTransferCreated(transfer) {
    console.log(`Transfer created: ${transfer.id}`);
    
    // Update transfer status in our database
    const StripeService = require('../../config/services/stripeServices');
    await StripeService.updateTransferStatus(transfer.id, transfer.status);
}

/**
 * Handle transfer paid
 */
async function handleTransferPaid(transfer) {
    console.log(`Transfer paid: ${transfer.id}`);
    
    // Update transfer status in our database
    const StripeService = require('../../config/services/stripeServices');
    await StripeService.updateTransferStatus(transfer.id, transfer.status);
}

/**
 * Handle transfer failed
 */
async function handleTransferFailed(transfer) {
    console.log(`Transfer failed: ${transfer.id}`);
    
    // Update transfer status in our database
    const StripeService = require('../../config/services/stripeServices');
    await StripeService.updateTransferStatus(transfer.id, transfer.status);
}

/**
 * Handle transfer updated
 */
async function handleTransferUpdated(transfer) {
    console.log(`Transfer updated: ${transfer.id}`);
    
    // Update transfer status in our database
    const StripeService = require('../../config/services/stripeServices');
    await StripeService.updateTransferStatus(transfer.id, transfer.status);
}

module.exports = {
    handleStripeWebhook
}; 