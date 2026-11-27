require('dotenv').config();

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const StripeService = require('../../config/services/stripeServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { User, CarBooking, CommissionPercentage } = require('../../models');
const axios = require("axios");
/**
 * Create Stripe Connect account for verified user
 */
async function  createStripeAccount(req, res) {
    try {
        const user_id = req.user.id;

        // Get user data
        const user = await User.findByPk(user_id);
        if (!user) {
            return errorResponse(res, 'User not found', 404);
        }

        // Check if user is verified
        if (user.is_verified !== '1') {
            return errorResponse(res, 'User must be verified before creating Stripe account', 422);
        }

        // Check if user already has a Stripe account
        if (user.stripe_customer_id) {
            return errorResponse(res, 'User already has a Stripe account', 422);
        }

        // Create Stripe Connect account
        const stripeAccount = await StripeService.createConnectAccount(user);

        // Create Stripe customer
        const stripeCustomer = await StripeService.createCustomer(user);

        // Update user with Stripe account details
        await user.update({
            stripe_customer_id: stripeAccount.id,
            stripe_customer_id: stripeCustomer.id,
            stripe_account_status: 'pending'
        });

        return successResponse(res, {
            message: 'Stripe account created successfully',
            stripe_customer_id: stripeAccount.id,
            stripe_customer_id: stripeCustomer.id,
            account_link: stripeAccount.id // You can generate account link here if needed
        }, 201);

    } catch (error) {
        console.error('Error creating Stripe account:', error);
        return errorResponse(res, 'Failed to create Stripe account', 500);
    }
}

/**
 * Create payment intents for car booking
 */
async function createBookingPaymentIntents(req, res) {
    try {
        const user_id = req.user.id;
        const { booking_id } = req.body;

        // Get booking details
        const booking = await CarBooking.findOne({
            where: { id: booking_id, user_id },
            include: [
                { model: User, as: 'User', attributes: ['id', 'stripe_customer_id'] }
            ]
        });

        if (!booking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        // Check if user has Stripe customer ID
        if (!booking.User.stripe_customer_id) {
            return errorResponse(res, 'User must have a Stripe account to make payments', 422);
        }

        // Get commission percentage
        const commissionConfig = await CommissionPercentage.findOne();
        const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

        // Parse calculated_price_json to get rental amount for commission calculation
        const calculatedPriceJson = JSON.parse(booking.calculated_price_json);
        const rentalCharges = calculatedPriceJson.rentalCharges;
        const rentalTotalPrice = rentalCharges.find(item => item.key === 'totalPrice')?.value || 0;
        
        // Calculate commission from rental charges total price
        const commissionCalculation = StripeService.calculateCommission(rentalTotalPrice, commissionPercentage);

        // Create advance rental payment intent
        const advanceRentalPaymentIntent = await StripeService.createAdvanceRentalPaymentIntent(
            booking,
            booking.User.stripe_customer_id
        );

        // Create rental payment intent
        const rentalPaymentIntent = await StripeService.createRentalPaymentIntent(
            booking,
            booking.User.stripe_customer_id
        );

        // Create security deposit payment intent
        const securityPaymentIntent = await StripeService.createSecurityPaymentIntent(
            booking,
            booking.User.stripe_customer_id
        );

        // Update booking with payment intent details
        await booking.update({
            advance_rental_payment_intent_id: advanceRentalPaymentIntent.id,
            rental_payment_intent_id: rentalPaymentIntent.id,
            security_payment_intent_id: securityPaymentIntent.id,
            advance_rental_payment_status: advanceRentalPaymentIntent.status,
            rental_payment_status: rentalPaymentIntent.status,
            security_payment_status: securityPaymentIntent.status,
            commission_amount: commissionCalculation.commissionAmount,
            commission_percentage: commissionCalculation.commissionPercentage
        });

        return successResponse(res, {
            message: 'Payment intents created successfully',
            advance_rental_payment_intent: {
                id: advanceRentalPaymentIntent.id,
                client_secret: advanceRentalPaymentIntent.client_secret,
                amount: advanceRentalPaymentIntent.amount,
                status: advanceRentalPaymentIntent.status
            },
            rental_payment_intent: {
                id: rentalPaymentIntent.id,
                client_secret: rentalPaymentIntent.client_secret,
                amount: rentalPaymentIntent.amount,
                status: rentalPaymentIntent.status
            },
            security_payment_intent: {
                id: securityPaymentIntent.id,
                client_secret: securityPaymentIntent.client_secret,
                amount: securityPaymentIntent.amount,
                status: securityPaymentIntent.status
            },
            commission: {
                percentage: commissionCalculation.commissionPercentage,
                amount: commissionCalculation.commissionAmount,
                amount_after_commission: commissionCalculation.amountAfterCommission
            }
        }, 201);

    } catch (error) {
        console.error('Error creating payment intents:', error);
        return errorResponse(res, 'Failed to create payment intents', 500);
    }
}

/**
 * Cancel payment intents for a booking
 */
async function cancelBookingPaymentIntents(req, res) {
    try {
        const user_id = req.user.id;
        const { booking_id } = req.body;

        // Get booking details
        const booking = await CarBooking.findOne({
            where: { id: booking_id, user_id }
        });

        if (!booking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        const cancelledIntents = [];

        // Cancel advance rental payment intent if exists
        if (booking.advance_rental_payment_intent_id) {
            try {
                await StripeService.cancelPaymentIntent(booking.advance_rental_payment_intent_id);
                await booking.update({ advance_rental_payment_status: 'canceled' });
                cancelledIntents.push('advance_rental');
            } catch (error) {
                console.error('Error canceling advance rental payment intent:', error);
            }
        }

        // Cancel rental payment intent if exists
        if (booking.rental_payment_intent_id) {
            try {
                await StripeService.cancelPaymentIntent(booking.rental_payment_intent_id);
                await booking.update({ rental_payment_status: 'canceled' });
                cancelledIntents.push('rental');
            } catch (error) {
                console.error('Error canceling rental payment intent:', error);
            }
        }

        // Cancel security payment intent if exists
        if (booking.security_payment_intent_id) {
            try {
                await StripeService.cancelPaymentIntent(booking.security_payment_intent_id);
                await booking.update({ security_payment_status: 'canceled' });
                cancelledIntents.push('security');
            } catch (error) {
                console.error('Error canceling security payment intent:', error);
            }
        }

        return successResponse(res, {
            message: 'Payment intents cancelled successfully',
            cancelled_intents: cancelledIntents
        }, 200);

    } catch (error) {
        console.error('Error canceling payment intents:', error);
        return errorResponse(res, 'Failed to cancel payment intents', 500);
    }
}

/**
 * Capture payment intents when trip is completed
 */
async function captureBookingPayments(req, res) {
    try {
        const user_id = req.user.id;
        const { booking_id } = req.body;

        // Get booking details
        const booking = await CarBooking.findOne({
            where: { id: booking_id, user_id },
            include: [
                { 
                    model: Car, 
                    include: [{ model: User, as: 'User', attributes: ['id', 'stripe_customer_id'] }] 
                }
            ]
        });

        if (!booking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        const capturedPayments = [];

        // Parse JSON string
        const calculatedPrice = JSON.parse(booking.calculated_price_json);
        // Access advanceRentalCharges
        const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
        // Example: totalPrice from advanceRentalCharges
        const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;

        // Get commission percentage
        const commissionConfig = await CommissionPercentage.findOne();
        const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%
        
        // Calculate commission from rental charges total price
        const commissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);


        // Capture advance rental payment intent
        if (booking.advance_rental_payment_intent_id && booking.advance_rental_payment_status === 'requires_capture') {
            try {
                const capturedAdvanceRental = await StripeService.capturePaymentIntent(booking.advance_rental_payment_intent_id);
                await booking.update({ advance_rental_payment_status: capturedAdvanceRental.status });
                capturedPayments.push('advance_rental');
            } catch (error) {
                console.error('Error capturing advance rental payment:', error);
            }
        }

        // Capture rental payment intent
        if (booking.rental_payment_intent_id && booking.rental_payment_status === 'requires_capture') {
            try {
                const capturedRental = await StripeService.capturePaymentIntent(booking.rental_payment_intent_id);
                await booking.update({ rental_payment_status: capturedRental.status });
                capturedPayments.push('rental');

                // Calculate commission from rental charges total price
                const rentalCommissionCalculation = StripeService.calculateCommission(rentalChargesTotal, commissionPercentage);

                // Transfer funds to car owner (after commission deduction)
                if (booking.Car.User.stripe_customer_id) {
                    const transferAmount = Math.round(booking.commission_amount * 100); // Convert to cents
                    await StripeService.transferToCarOwner(
                        transferAmount,
                        booking.Car.User.stripe_customer_id,
                        {
                            booking_id: booking.id.toString(),
                            transfer_type: 'rental_payment',
                            commission_deducted: booking.commission_amount.toString()
                        },
                        {
                            userId: booking.Car.user_id,
                            transfer_type: 'rental_payment',
                            booking_type: 'CarBooking',
                            bookingId: booking.id,
                            metadata: {
                                commission_percentage: commissionPercentage,
                                original_amount: rentalChargesTotal,
                                commission_amount: rentalCommissionCalculation.commissionAmount,
                                transfer_amount: rentalCommissionCalculation.amountAfterCommission
                            }
                        }
                    );
                }
            } catch (error) {
                console.error('Error capturing rental payment:', error);
            }
        }

        // Capture security deposit payment intent
        if (booking.security_payment_intent_id && booking.security_payment_status === 'requires_capture') {
            try {
                const capturedSecurity = await StripeService.capturePaymentIntent(booking.security_payment_intent_id);
                await booking.update({ security_payment_status: capturedSecurity.status });
                capturedPayments.push('security');
            } catch (error) {
                console.error('Error capturing security payment:', error);
            }
        }

        return successResponse(res, {
            message: 'Payments captured successfully',
            captured_payments: capturedPayments
        }, 200);

    } catch (error) {
        console.error('Error capturing payments:', error);
        return errorResponse(res, 'Failed to capture payments', 500);
    }
}

/**
 * Get payment intent status
 */
async function getPaymentIntentStatus(req, res) {
    try {
        const { payment_intent_id } = req.params;

        const paymentIntent = await StripeService.getPaymentIntent(payment_intent_id);

        return successResponse(res, {
            payment_intent: {
                id: paymentIntent.id,
                status: paymentIntent.status,
                amount: paymentIntent.amount,
                currency: paymentIntent.currency,
                created: paymentIntent.created
            }
        }, 200);

    } catch (error) {
        console.error('Error getting payment intent status:', error);
        return errorResponse(res, 'Failed to get payment intent status', 500);
    }
}

/**
 * Refund a payment
 */
async function refundPayment(req, res) {
    try {
        const { payment_intent_id } = req.params;
        const { amount } = req.body; // Optional: amount to refund

        const refund = await StripeService.createRefund(payment_intent_id, amount);

        return successResponse(res, {
            message: 'Refund created successfully',
            refund: {
                id: refund.id,
                amount: refund.amount,
                status: refund.status,
                created: refund.created
            }
        }, 200);

    } catch (error) {
        console.error('Error creating refund:', error);
        return errorResponse(res, 'Failed to create refund', 500);
    }
}

/**
 * Generate account link for completing Stripe Connect setup
 */
async function generateAccountLink(req, res) {
    try {
        const user_id = req.user.id;

        // Get user data
        const user = await User.findByPk(user_id);
        if (!user) {
            return errorResponse(res, 'User not found', 404);
        }

        // Check if user has a Stripe account
        if (!user.stripe_customer_id) {
            return errorResponse(res, 'User does not have a Stripe account. Please create one first.', 422);
        }

        // Generate account link for completing setup
        const accountLink = await StripeService.createAccountLink(user.stripe_customer_id);

        return successResponse(res, {
            message: 'Account link generated successfully',
            account_link: accountLink.url,
            expires_at: accountLink.expires_at,
            stripe_customer_id: user.stripe_customer_id
        });

    } catch (error) {
        console.error('Error generating account link:', error);
        return errorResponse(res, 'Failed to generate account link', 500);
    }
}

/**
 * Check Stripe Connect account status
 */
async function checkAccountStatus(req, res) {
    try {
        const user_id = req.user.id;

        // Get user data
        const user = await User.findByPk(user_id);
        if (!user) {
            return errorResponse(res, 'User not found', 404);
        }

        // Check if user has a Stripe account
        if (!user.stripe_customer_id) {
            return errorResponse(res, 'User does not have a Stripe account', 422);
        }

        // Get account details from Stripe
        const accountDetails = await StripeService.getAccountDetails(user.stripe_customer_id);

        // Update user's account status based on Stripe data
        let accountStatus = 'pending';
        if (accountDetails.charges_enabled && accountDetails.payouts_enabled) {
            accountStatus = 'active';
        } else if (accountDetails.charges_enabled) {
            accountStatus = 'restricted';
        }

        // Update user's account status in database
        await user.update({ stripe_account_status: accountStatus });

        return successResponse(res, {
            message: 'Account status retrieved successfully',
            account_status: accountStatus,
            charges_enabled: accountDetails.charges_enabled,
            payouts_enabled: accountDetails.payouts_enabled,
            details_submitted: accountDetails.details_submitted,
            requirements: accountDetails.requirements,
            stripe_customer_id: user.stripe_customer_id
        });

    } catch (error) {
        console.error('Error checking account status:', error);
        return errorResponse(res, 'Failed to check account status', 500);
    }
}

// Manual Stripe account creation endpoint
async function createStripeAccountManually(req, res) {
    try {
        const userId = req.user.id;
        
        // Get user with current Stripe status
        const user = await User.findByPk(userId);
        
        if (!user) {
            return errorResponse(res, 'User not found', 404);
        }

        // Check if user already has Stripe account
        if (user.stripe_customer_id && user.stripe_customer_id) {
            return errorResponse(res, 'Stripe account already exists for this user', 400);
        }

        // Check if user is verified
        if (user.is_verified !== '1') {
            return errorResponse(res, 'User must be verified before creating Stripe account', 400);
        }

        let stripeAccount = null;
        let stripeCustomer = null;
        let updateData = {};

        try {
            // Create Stripe Connect account
            stripeAccount = await StripeService.createConnectAccount(user);
            updateData.stripe_customer_id = stripeAccount.id;
            updateData.stripe_account_status = 'pending';
            
            console.log(`Stripe Connect account created: ${stripeAccount.id}`);
        } catch (stripeError) {
            console.error('Error creating Stripe Connect account:', stripeError);
            
            if (stripeError.type === 'StripeInvalidRequestError' && 
                stripeError.message.includes('Connect')) {
                return errorResponse(res, {
                    message: 'Stripe Connect is not enabled on this account',
                    details: 'Please enable Stripe Connect in your Stripe Dashboard to create accounts for users',
                    error: stripeError.message
                }, 400);
            }
            
            return errorResponse(res, {
                message: 'Failed to create Stripe Connect account',
                details: stripeError.message
            }, 500);
        }

        try {
            // Create Stripe customer
            stripeCustomer = await StripeService.createCustomer(user);
            updateData.stripe_customer_id = stripeCustomer.id;
            
            console.log(`Stripe customer created: ${stripeCustomer.id}`);
        } catch (stripeError) {
            console.error('Error creating Stripe customer:', stripeError);
            
            // If customer creation fails, we should clean up the account
            if (stripeAccount) {
                try {
                    await StripeService.cancelPaymentIntent(stripeAccount.id);
                } catch (cleanupError) {
                    console.error('Error cleaning up Stripe account:', cleanupError);
                }
            }
            
            return errorResponse(res, {
                message: 'Failed to create Stripe customer',
                details: stripeError.message
            }, 500);
        }

        // Update user with Stripe account details
        await user.update(updateData);

        const data = {
            message: 'Stripe account created successfully',
            stripe_customer_id: stripeAccount.id,
            stripe_customer_id: stripeCustomer.id,
            stripe_account_status: 'pending'
        };

        successResponse(res, data);
    } catch (error) {
        console.error('Error in createStripeAccountManually:', error);
        errorResponse(res, 'Internal server error', 500);
    }
}

// Stripe account Return endpoint
// async function handleStripeConnectReturn(req, res) {
//     try {
//         const { code, state } = req.query; // state will be your user_id

//         if (!code) return errorResponse(res, 'No code provided', 422);
//         if (!state) return errorResponse(res, 'No state (user ID) provided', 422);

//         const tokenResponse = await axios.post(
//             "https://connect.stripe.com/oauth/token",
//             new URLSearchParams({
//                 grant_type: "authorization_code",
//                 code,
//                 client_id: process.env.STRIPE_CLIENT_ID,
//                 client_secret: process.env.STRIPE_SECRET_KEY
//             }).toString(),
//             {
//                 headers: { "Content-Type": "application/x-www-form-urlencoded" }
//             }
//         );

//         const { stripe_user_id } = tokenResponse.data;
//         if (!stripe_user_id) return errorResponse(res, 'Stripe did not return account ID', 422);

//         // Update user in DB
//         await User.update(
//             {
//                 stripe_account_id: stripe_user_id,
//                 stripe_account_status: 'active'
//             },
//             { where: { id: state } } // state is user_id
//         );

//         successResponse(res, { message: 'Stripe account connected', stripe_account_id: stripe_user_id }, 200);
//     } catch (error) {
//         console.error(error.response?.data || error.message);
//         return errorResponse(res, 'Stripe OAuth failed', 500);
//     }
// }

async function handleStripeConnectReturn(req, res) {
    try {
        const { code, state } = req.query; // state will be your user_id

        if (!code) return res.redirect('/user/stripe/connect-error');
        if (!state) return res.redirect('/user/stripe/connect-error');

        const tokenResponse = await axios.post(
            "https://connect.stripe.com/oauth/token",
            new URLSearchParams({
                grant_type: "authorization_code",
                code,
                client_id: process.env.STRIPE_CLIENT_ID,
                client_secret: process.env.STRIPE_SECRET_KEY
            }).toString(),
            {
                headers: { "Content-Type": "application/x-www-form-urlencoded" }
            }
        );

        const { stripe_user_id } = tokenResponse.data;
        if (!stripe_user_id) return res.redirect('/user/stripe/connect-error');


        // Step 1 — Exchange OAuth code
        // const tokenResponse = await axios.post(
        //     "https://connect.stripe.com/oauth/token",
        //     new URLSearchParams({
        //         grant_type: "authorization_code",
        //         code,
        //         client_id: process.env.STRIPE_CLIENT_ID,
        //         client_secret: process.env.STRIPE_SECRET_KEY
        //     }).toString(),
        //     { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        // );

        // const { stripe_user_id } = tokenResponse.data;
        // if (!stripe_user_id) return res.redirect('/user/stripe/connect-error');

        // // Step 2 — Retrieve the Stripe Account
        // const account = await stripe.accounts.retrieve(stripe_user_id);

        // // Step 3 — Detect RESTRICTED accounts
        // const isRestricted =
        //     !account.charges_enabled ||
        //     !account.payouts_enabled ||
        //     (account.requirements?.disabled_reason || null) ||
        //     (account.requirements?.currently_due?.length > 0);

        // if (isRestricted) {
        //     // Optional: store account_id for later, but mark as INACTIVE
        //     await User.update(
        //         {
        //             stripe_account_id: stripe_user_id,
        //             stripe_account_status: 'restricted'
        //         },
        //         { where: { id: state } }
        //     );

        //     return res.redirect('/user/stripe/connect-success');

        //     // return res.redirect('/user/stripe/account-restricted');
        // }

        // Update user in DB
        await User.update(
            {
                stripe_account_id: stripe_user_id,
                stripe_account_status: 'active'
            },
            { where: { id: state } }
        );

        return res.redirect('/user/stripe/connect-success');
        // successResponse(res, { message: 'Stripe account connected', stripe_account_id: stripe_user_id }, 200);
    } catch (error) {
        console.error(error.response?.data || error.message);
        return res.redirect('/user/stripe/connect-error');
    }
}

async function handleStripeConnectSuccess(req, res) {
    successResponse(res, { message: 'Stripe account connected' }, 200);
}

async function handleStripeConnectError(req, res) {
    return errorResponse(res, 'Stripe OAuth failed', 500);
}

async function getStripeConnectUrl(req, res) {
    try {
        const userId = req.user.id; // from session/auth middleware

        const connectUrl = `https://connect.stripe.com/oauth/authorize` +
            `?response_type=code` +
            `&client_id=${process.env.STRIPE_CLIENT_ID}` +
            `&scope=read_write` +
            `&state=${encodeURIComponent(userId)}`; 

        // console.log(`Redirecting to Stripe Connect URL: ${connectUrl}`);
        return successResponse(res, {
            message: 'Stripe Connect Url created successfully',
            connect_link: connectUrl
        }, 200);
    } catch (error) {
        console.error("Error starting Stripe Connect OAuth:", error);
        return errorResponse(res, 'Could not start Stripe Connect flow', 500);

    }
}


module.exports = {
    createStripeAccount,
    createBookingPaymentIntents,
    cancelBookingPaymentIntents,
    captureBookingPayments,
    getPaymentIntentStatus,
    refundPayment,
    generateAccountLink,
    checkAccountStatus,
    createStripeAccountManually,
    handleStripeConnectReturn,
    handleStripeConnectError,
    handleStripeConnectSuccess,
    getStripeConnectUrl,
}; 