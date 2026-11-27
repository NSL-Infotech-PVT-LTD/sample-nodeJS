const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { EarningHistory } = require('../../models');

class StripeService {
  /**
   * Create a Stripe Connect account for a user
   * @param {Object} userData - User data for account creation
   * @returns {Object} Stripe account object
   */
  static async createConnectAccount(userData) {
    try {
      // Prepare individual data with proper validation
      const individualData = {
        first_name: userData.name?.split(' ')[0] || '',
        last_name: userData.name?.split(' ').slice(1).join(' ') || '',
        email: userData.email,
      };

      // Only add phone if it exists and is not empty
      if (userData.phone_no && userData.phone_no.trim() !== '') {
        individualData.phone = userData.phone_no;
      }

      const account = await stripe.accounts.create({
        type: 'express',
        country: 'US', // You can make this dynamic based on user location
        email: userData.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: 'individual',
        individual: individualData,
      });

      return account;
    } catch (error) {
      console.error('Error creating Stripe Connect account:', error);
      throw error;
    }
  }

  /**
   * Create a Stripe customer for a user
   * @param {Object} userData - User data for customer creation
   * @returns {Object} Stripe customer object
   */
  static async createCustomer(userData) {
    try {
      const customerData = {
        email: userData.email,
        name: userData.name,
        metadata: {
          user_id: userData.id.toString(),
        },
      };

      // Only add phone if it exists and is not empty
      if (userData.phone_no && userData.phone_no.trim() !== '') {
        customerData.phone = userData.phone_no;
      }

      const customer = await stripe.customers.create(customerData);

      return customer;
    } catch (error) {
      console.error('Error creating Stripe customer:', error);
      throw error;
    }
  }

  /**
   * Create a payment intent for rental payment
   * @param {Object} bookingData - Booking data
   * @param {string} customerId - Stripe customer ID
   * @returns {Object} Stripe payment intent object
   */
  static async createRentalPaymentIntent(bookingData, customerId) {
    try {
      // Parse calculated_price_json if it's a string, otherwise use it directly
      let calculatedPriceJson;
      if (typeof bookingData.calculated_price_json === 'string') {
        calculatedPriceJson = JSON.parse(bookingData.calculated_price_json);
      } else {
        calculatedPriceJson = bookingData.calculated_price_json;
      }
      const rentalCharges = calculatedPriceJson.rentalCharges;
      
      if (!rentalCharges || !Array.isArray(rentalCharges)) {
        throw new Error('rentalCharges is not found or is not an array');
      }
      
      const totalPrice = rentalCharges.find(item => item.key === 'totalPrice')?.value || 0;
      
      const amount = Math.round(parseFloat(totalPrice) * 100); // Convert to cents
      console.log('Rental amount:', totalPrice, 'cents:', amount);

      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: 'usd',
        customer: customerId,
        metadata: {
          booking_id: bookingData.id.toString(),
          payment_type: 'rental',
          user_id: bookingData.user_id.toString(),
          car_id: bookingData.car_id.toString(),
        },
        automatic_payment_methods: {
          enabled: true,
        },
        capture_method: 'manual', // Hold the payment until trip completion
      });

      return paymentIntent;
    } catch (error) {
      console.error('Error creating rental payment intent:', error);
      throw error;
    }
  }

  /**
   * Create a payment intent for advance rental payment
   * @param {Object} bookingData - Booking data
   * @param {string} customerId - Stripe customer ID
   * @returns {Object} Stripe payment intent object
   */
  static async createAdvanceRentalPaymentIntent(bookingData, customerId) {
    try {
      // Parse calculated_price_json if it's a string, otherwise use it directly
      let calculatedPriceJson;
      if (typeof bookingData.calculated_price_json === 'string') {
        calculatedPriceJson = JSON.parse(bookingData.calculated_price_json);
      } else {
        calculatedPriceJson = bookingData.calculated_price_json;
      }
      
      console.log('Advance rental - calculatedPriceJson type:', typeof calculatedPriceJson);
      console.log('Advance rental - calculatedPriceJson:', JSON.stringify(calculatedPriceJson, null, 2));
      console.log('Advance rental - advanceRentalCharges:', calculatedPriceJson.advanceRentalCharges);
      
      const advanceRentalCharges = calculatedPriceJson.advanceRentalCharges;
      
      if (!advanceRentalCharges || !Array.isArray(advanceRentalCharges)) {
        throw new Error('advanceRentalCharges is not found or is not an array');
      }
      
      const totalPrice = advanceRentalCharges.find(item => item.key === 'totalPrice')?.value || 0;
      
      const amount = Math.round(parseFloat(totalPrice) * 100); // Convert to cents
      console.log('Advance rental amount:', totalPrice, 'cents:', amount);

      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: 'usd',
        customer: customerId,
        metadata: {
          booking_id: bookingData.id.toString(),
          payment_type: 'advance_rental',
          user_id: bookingData.user_id.toString(),
          car_id: bookingData.car_id.toString(),
        },
        automatic_payment_methods: {
          enabled: true,
        },
        capture_method: 'manual', // Hold the payment until trip completion
      });

      return paymentIntent;
    } catch (error) {
      console.error('Error creating advance rental payment intent:', error);
      throw error;
    }
  }

  /**
   * Create a payment intent for security deposit
   * @param {Object} bookingData - Booking data
   * @param {string} customerId - Stripe customer ID
   * @returns {Object} Stripe payment intent object
   */
  static async createSecurityPaymentIntent(bookingData, customerId) {
    try {
      // Parse calculated_price_json if it's a string, otherwise use it directly
      let calculatedPriceJson;
      if (typeof bookingData.calculated_price_json === 'string') {
        calculatedPriceJson = JSON.parse(bookingData.calculated_price_json);
      } else {
        calculatedPriceJson = bookingData.calculated_price_json;
      }
      const securityDeposit = calculatedPriceJson.securityDeposit;
      
      if (!securityDeposit || !Array.isArray(securityDeposit)) {
        throw new Error('securityDeposit is not found or is not an array');
      }
      
      const totalPrice = securityDeposit.find(item => item.key === 'totalPrice')?.value || 0;
      
      const amount = Math.round(parseFloat(totalPrice) * 100); // Convert to cents
      console.log('Security deposit amount:', totalPrice, 'cents:', amount);

      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: 'usd',
        customer: customerId,
        metadata: {
          booking_id: bookingData.id.toString(),
          payment_type: 'security_deposit',
          user_id: bookingData.user_id.toString(),
          car_id: bookingData.car_id.toString(),
        },
        automatic_payment_methods: {
          enabled: true,
        },
        capture_method: 'manual', // Hold the payment until trip completion
      });

      return paymentIntent;
    } catch (error) {
      console.error('Error creating security payment intent:', error);
      throw error;
    }
  }

  /**
   * Create a setup intent for saving payment method (replaces multiple payment intents)
   * @param {Object} bookingData - Booking data
   * @param {string} customerId - Stripe customer ID
   * @returns {Object} Stripe setup intent object
   */
  static async createSetupIntent(bookingData, customerId) {
    try {
      const setupIntent = await stripe.setupIntents.create({
        customer: customerId,
        payment_method_types: ['card'],
        metadata: {
          booking_id: bookingData.id.toString(),
          user_id: bookingData.user_id.toString(),
          car_id: bookingData.car_id.toString(),
          payment_types: 'advance_rental,rental,security_deposit'
        },
        usage: 'off_session', // Allow future off-session payments
      });

      return setupIntent;
    } catch (error) {
      console.error('Error creating setup intent:', error);
      throw error;
    }
  }

  /**
   * Create a payment method from setup intent for immediate authorization
   * @param {string} setupIntentId - Stripe setup intent ID
   * @param {string} paymentMethodId - Stripe payment method ID
   * @returns {Object} Stripe setup intent object
   */
  static async confirmSetupIntent(setupIntentId, paymentMethodId) {
    try {
      const setupIntent = await stripe.setupIntents.confirm(setupIntentId, {
        payment_method: paymentMethodId,
      });

      return setupIntent;
    } catch (error) {
      console.error('Error confirming setup intent:', error);
      throw error;
    }
  }

  /**
   * Create payment intents using saved payment method (for later capture)
   * @param {Object} bookingData - Booking data
   * @param {string} customerId - Stripe customer ID
   * @param {string} paymentMethodId - Stripe payment method ID
   * @returns {Object} Object containing all three payment intents
   */
  static async createPaymentIntentsWithSavedMethod(bookingData, customerId, paymentMethodId) {
    try {
      // Parse calculated_price_json if it's a string, otherwise use it directly
      let calculatedPriceJson;
      if (typeof bookingData.calculated_price_json === 'string') {
        calculatedPriceJson = JSON.parse(bookingData.calculated_price_json);
      } else {
        calculatedPriceJson = bookingData.calculated_price_json;
      }

      const advanceRentalCharges = calculatedPriceJson.advanceRentalCharges;
      const rentalCharges = calculatedPriceJson.rentalCharges;
      const securityDeposit = calculatedPriceJson.securityDeposit;

      if (!advanceRentalCharges || !Array.isArray(advanceRentalCharges)) {
        throw new Error('advanceRentalCharges is not found or is not an array');
      }
      if (!rentalCharges || !Array.isArray(rentalCharges)) {
        throw new Error('rentalCharges is not found or is not an array');
      }
      if (!securityDeposit || !Array.isArray(securityDeposit)) {
        throw new Error('securityDeposit is not found or is not an array');
      }

      const advanceRentalAmount = Math.round(parseFloat(advanceRentalCharges.find(item => item.key === 'totalPrice')?.value || 0) * 100);
      const rentalAmount = Math.round(parseFloat(rentalCharges.find(item => item.key === 'totalPrice')?.value || 0) * 100);
      const securityAmount = Math.round(parseFloat(securityDeposit.find(item => item.key === 'totalPrice')?.value || 0) * 100);

      // Create all three payment intents with the saved payment method
      const [advanceRentalPaymentIntent, rentalPaymentIntent, securityPaymentIntent] = await Promise.all([
        stripe.paymentIntents.create({
          amount: advanceRentalAmount,
          currency: 'usd',
          customer: customerId,
          payment_method: paymentMethodId,
          off_session: true, // Use saved payment method
          confirm: true, // Confirm immediately
          capture_method: 'manual',
          metadata: {
            booking_id: bookingData.id.toString(),
            payment_type: 'advance_rental',
            user_id: bookingData.user_id.toString(),
            car_id: bookingData.car_id.toString(),
          },
        }),
        stripe.paymentIntents.create({
          amount: rentalAmount,
          currency: 'usd',
          customer: customerId,
          payment_method: paymentMethodId,
          off_session: true,
          confirm: true,
          capture_method: 'manual',
          metadata: {
            booking_id: bookingData.id.toString(),
            payment_type: 'rental',
            user_id: bookingData.user_id.toString(),
            car_id: bookingData.car_id.toString(),
          },
        }),
        stripe.paymentIntents.create({
          amount: securityAmount,
          currency: 'usd',
          customer: customerId,
          payment_method: paymentMethodId,
          off_session: true,
          confirm: true,
          capture_method: 'manual',
          metadata: {
            booking_id: bookingData.id.toString(),
            payment_type: 'security_deposit',
            user_id: bookingData.user_id.toString(),
            car_id: bookingData.car_id.toString(),
          },
        })
      ]);

      return {
        advanceRentalPaymentIntent,
        rentalPaymentIntent,
        securityPaymentIntent
      };
    } catch (error) {
      console.error('Error creating payment intents with saved method:', error);
      throw error;
    }
  }

  /**
   * Check if payment intent is ready for capture
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {boolean} True if ready for capture
   */
  static async isPaymentIntentReadyForCapture(paymentIntentId) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      return paymentIntent.status === 'requires_capture';
    } catch (error) {
      console.error('Error checking payment intent status:', error);
      return false;
    }
  }

  /**
   * Get payment intent status and details
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {Object} Payment intent status and details
   */
  static async getPaymentIntentStatus(paymentIntentId) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      return {
        id: paymentIntent.id,
        status: paymentIntent.status,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        client_secret: paymentIntent.client_secret,
        metadata: paymentIntent.metadata,
        created: paymentIntent.created,
        last_payment_error: paymentIntent.last_payment_error,
        next_action: paymentIntent.next_action
      };
    } catch (error) {
      console.error('Error retrieving payment intent status:', error);
      throw error;
    }
  }

  /**
   * Check if payment intent can be captured
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {Object} Capture eligibility info
   */
  static async checkCaptureEligibility(paymentIntentId) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      
      const canCapture = paymentIntent.status === 'requires_capture';
      const status = paymentIntent.status;
      const amount = paymentIntent.amount;
      
      return {
        canCapture,
        status,
        amount,
        reason: canCapture ? 'Ready for capture' : `Cannot capture - status is ${status}`
      };
    } catch (error) {
      console.error('Error checking capture eligibility:', error);
      throw error;
    }
  }

  /**
   * Capture a payment intent (release the held payment)
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {Object} Stripe payment intent object
   */
  static async capturePaymentIntent(paymentIntentId) {
    try {
      // First check if the payment intent is ready for capture
      const eligibility = await this.checkCaptureEligibility(paymentIntentId);
      
      if (!eligibility.canCapture) {
        throw new Error(`Cannot capture payment intent: ${eligibility.reason}`);
      }

      const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId);
      console.log(`Payment intent ${paymentIntentId} captured successfully. New status: ${paymentIntent.status}`);
      return paymentIntent;
    } catch (error) {
      console.error('Error capturing payment intent:', error);
      throw error;
    }
  }
  
  /**
   * Capture a penalty payment intent (release the held payment)
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @param {number} penaltyPrice - Penalty amount to capture
   * @returns {Object} Stripe payment intent object
   */
  static async capturePenaltyPaymentIntent(paymentIntentId, penaltyPrice) {
    try {
      // Validate parameters
      if (!paymentIntentId) {
        throw new Error('Payment intent ID is required');
      }
      
      if (!penaltyPrice || typeof penaltyPrice !== 'number' || penaltyPrice <= 0) {
        throw new Error('Valid penalty price is required');
      }

      // First check if the payment intent is ready for capture
      const eligibility = await this.checkCaptureEligibility(paymentIntentId);
      
      if (!eligibility.canCapture) {
        throw new Error(`Cannot capture payment intent: ${eligibility.reason}`);
      }

      // Capture the payment intent with the specified penalty amount
      const paymentIntent = await stripe.paymentIntents.capture(paymentIntentId, {
        amount_to_capture: Math.round(penaltyPrice * 100), // Convert to cents and ensure integer
      });
      console.log(`Payment intent ${paymentIntentId} captured successfully for penalty amount: $${penaltyPrice}. New status: ${paymentIntent.status}`);
      return paymentIntent;
    } catch (error) {
      console.error('Error capturing penalty payment intent:', error);
      throw error;
    }
  }

  /**
   * Cancel a payment intent
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {Object} Stripe payment intent object
   */
  static async cancelPaymentIntent(paymentIntentId) {
    try {
      const paymentIntent = await stripe.paymentIntents.cancel(paymentIntentId);
      return paymentIntent;
    } catch (error) {
      console.error('Error canceling payment intent:', error);
      throw error;
    }
  }

  /**
   * Transfer funds to car owner's Stripe account
   * @param {number} amount - Amount to transfer in cents
   * @param {string} destinationAccountId - Car owner's Stripe account ID
   * @param {Object} metadata - Additional metadata
   * @param {Object} transferData - Additional transfer data for logging
   * @returns {Object} Stripe transfer object
   */
  // static async transferToCarOwner(amount, destinationAccountId, metadata, transferData = {}) {
  //   // Prepare request data for logging
  //   const requestData = {
  //     amount: amount,
  //     currency: 'usd',
  //     destination: destinationAccountId,
  //     metadata: metadata,
  //   };

  //   try {
  //     // Create transfer
  //     const transfer = await stripe.transfers.create(requestData);

  //     // Log the transfer if transferData is provided
  //     if (transferData.userId && transferData.transfer_type) {
  //       await this.logTransfer(transfer, requestData, transferData);
  //     }

  //     return transfer;
  //   } catch (error) {
  //     console.error('Error transferring to car owner:', error);
      
  //     // Log failed transfer if transferData is provided
  //     if (transferData.userId && transferData.transfer_type) {
  //       await this.logFailedTransfer(error, requestData, transferData);
  //     }
      
  //     throw error;
  //   }
  // }
  
  static async transferToCarOwner(amount, destinationAccountId, metadata, transferData = {}) {
    // Prepare request data for logging
    const requestData = {
      amount: amount,
      currency: 'usd',
      destination: "null",
      metadata: metadata,
    };

    try {

      // Log the transfer if transferData is provided
      if (transferData.userId && transferData.transfer_type) {
        
        await EarningHistory.create({
          user_id: transferData.userId,
          amount: requestData.amount,
          currency: requestData.currency,
          earning_type: transferData.transfer_type,
          booking_id: transferData.bookingId || null,
          request_json: requestData,
          booking_type: transferData.booking_type || null,
          metadata: transferData.metadata || null
        });
      }

      return requestData;
    } catch (error) {
      console.error('Error transferring to car owner:', error);
      
      // Log failed transfer if transferData is provided
      if (transferData.userId && transferData.transfer_type) {
        await this.logFailedTransfer(error, requestData, transferData);
      }
      
      throw error;
    }
  }

  /**
   * Log a successful transfer to the database
   * @param {Object} transfer - Stripe transfer object
   * @param {Object} requestData - Request data sent to Stripe
   * @param {Object} transferData - Additional transfer data
   */
  static async logTransfer(transfer, requestData, transferData) {
    try {
      // const { StripeTransfer } = require('../../models');
      
      // await StripeTransfer.create({
      //   transfer_id: transfer.id,
      //   user_id: transferData.userId,
      //   amount: transfer.amount,
      //   currency: transfer.currency,
      //   destination_account_id: transfer.destination,
      //   status: transfer.status,
      //   transfer_type: transferData.transfer_type,
      //   booking_id: transferData.bookingId || null,
      //   payment_intent_id: transferData.paymentIntentId || null,
      //   request_json: requestData,
      //   response_json: transfer,
      //   booking_type: transferData.booking_type || null,
      //   metadata: transferData.metadata || null
      // });
      
      await EarningHistory.create({
        user_id: transferData.userId,
        amount: transfer.amount,
        currency: transfer.currency,
        earning_type: transferData.transfer_type,
        booking_id: transferData.bookingId || null,
        request_json: transfer,
        booking_type: transferData.booking_type || null,
        metadata: transferData.metadata || null
      });
      console.log(`Transfer logged successfully: ${transfer.id}`);
    } catch (error) {
      console.error('Error logging transfer:', error);
    }
  }

  /**
   * Log a failed transfer to the database
   * @param {Error} error - Error object
   * @param {Object} requestData - Request data sent to Stripe
   * @param {Object} transferData - Additional transfer data
   */
  static async logFailedTransfer(error, requestData, transferData) {
    try {
      const { StripeTransfer } = require('../../models');
      
      // await StripeTransfer.create({
      //   transfer_id: `failed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      //   user_id: transferData.userId,
      //   amount: requestData.amount,
      //   currency: requestData.currency,
      //   destination_account_id: requestData.destination,
      //   status: 'failed',
      //   transfer_type: transferData.transfer_type,
      //   booking_id: transferData.bookingId || null,
      //   payment_intent_id: transferData.paymentIntentId || null,
      //   request_json: requestData,
      //   response_json: {
      //     error: {
      //       type: error.type,
      //       message: error.message,
      //       code: error.code
      //     }
      //   },
      //   error_message: error.message,
      //   metadata: transferData.metadata || null
      // });
      
      await EarningHistory.create({
        user_id: transferData.userId,
        amount: requestData.amount,
        currency: requestData.currency,
        earning_type: transferData.transfer_type,
        booking_id: transferData.bookingId || null,
        request_json: requestData,
        booking_type: transferData.booking_type || null,
        metadata: transferData.metadata || null
      });

      console.log(`Failed transfer logged successfully`);
    } catch (logError) {
      console.error('Error logging failed transfer:', logError);
    }
  }

  /**
   * Get payment intent details
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @returns {Object} Stripe payment intent object
   */
  static async getPaymentIntent(paymentIntentId) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      return paymentIntent;
    } catch (error) {
      console.error('Error retrieving payment intent:', error);
      throw error;
    }
  }

  /**
   * Create a refund
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @param {number} amount - Amount to refund in cents (optional)
   * @returns {Object} Stripe refund object
   */
  static async createRefund(paymentIntentId, amount = null) {
    try {
      const refundData = {
        payment_intent: paymentIntentId,
      };

      if (amount) {
        refundData.amount = amount;
      }

      const refund = await stripe.refunds.create(refundData);
      return refund;
    } catch (error) {
      console.error('Error creating refund:', error);
      throw error;
    }
  }

  /**
   * Calculate commission amount
   * @param {number} totalAmount - Total rental amount
   * @param {number} commissionPercentage - Commission percentage
   * @returns {Object} Commission calculation result
   */
  static calculateCommission(totalAmount, commissionPercentage) {
    const commissionAmount = (totalAmount * commissionPercentage) / 100;
    
    // Amount left after commission
    const amountAfterCommission = totalAmount - commissionAmount;

    // Apply 5% tax on the amount after commission
    const taxRate = 5 / 100;
    const taxAmount = amountAfterCommission * taxRate;

    // Final amount after commission and tax
    const finalAmount = amountAfterCommission - taxAmount;

    return {
      commissionAmount: parseFloat(commissionAmount.toFixed(2)),
      taxAmount: parseFloat(taxAmount.toFixed(2)),
      amountAfterCommission: parseFloat(finalAmount.toFixed(2)),
      commissionPercentage: commissionPercentage,
      taxPercentage: 5
    };
  }


  /**
   * Create account link for completing Stripe Connect setup
   * @param {string} accountId - Stripe Connect account ID
   * @returns {Object} Stripe account link object
   */
  static async createAccountLink(accountId,accountType) {
    try {
      // Get the frontend URL from environment variables
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
      
      // Log the URL being used for debugging
      console.log('Creating account link with frontend URL:', frontendUrl);
      
      const accountLink = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: `${frontendUrl}/stripe-connect-refresh?account_id=${accountId}&account_type=${accountType}`,
        return_url: `${frontendUrl}/stripe-connect-redirect?account_id=${accountId}&account_type=${accountType}`,
        type: 'account_onboarding',
      });

      return accountLink;
    } catch (error) {
      console.error('Error creating account link:', error);
      throw error;
    }
  }

  /**
   * Create account link with custom URLs
   * @param {string} accountId - Stripe Connect account ID
   * @param {string} returnUrl - Custom return URL
   * @param {string} refreshUrl - Custom refresh URL
   * @returns {Object} Stripe account link object
   */
  static async createAccountLinkWithCustomUrls(accountId, returnUrl, refreshUrl) {
    try {
      const accountLink = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      });

      return accountLink;
    } catch (error) {
      console.error('Error creating account link with custom URLs:', error);
      throw error;
    }
  }

  /**
   * Create Stripe Connect account for car listings
   * @param {Object} userData - User data for account creation
   * @returns {Object} Stripe account object
   */
  static async createCarListingConnectAccount(userData) {
    try {
      // Prepare individual data with proper validation
      const individualData = {
        first_name: userData.name?.split(' ')[0] || '',
        last_name: userData.name?.split(' ').slice(1).join(' ') || '',
        email: userData.email,
      };

      // Only add phone if it exists and is not empty
      if (userData.phone_no && userData.phone_no.trim() !== '') {
        individualData.phone = userData.phone_no;
      }

      const account = await stripe.accounts.create({
        type: 'express',
        country: 'US', // You can make this dynamic based on user location
        email: userData.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: 'individual',
        individual: individualData,
        metadata: {
          user_id: userData.id.toString(),
          account_type: 'car_listing',
        },
      });

      return account;
    } catch (error) {
      console.error('Error creating car listing Stripe Connect account:', error);
      throw error;
    }
  }

  /**
   * Create Stripe Connect account for carrier package delivery
   * @param {Object} userData - User data for account creation
   * @returns {Object} Stripe account object
   */
  static async createCarrierDeliveryConnectAccount(userData) {
    try {
      // Prepare individual data with proper validation
      const individualData = {
        first_name: userData.name?.split(' ')[0] || '',
        last_name: userData.name?.split(' ').slice(1).join(' ') || '',
        email: userData.email,
      };

      // Only add phone if it exists and is not empty
      if (userData.phone_no && userData.phone_no.trim() !== '') {
        individualData.phone = userData.phone_no;
      }

      const account = await stripe.accounts.create({
        type: 'express',
        country: 'US', // You can make this dynamic based on user location
        email: userData.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: 'individual',
        individual: individualData,
        metadata: {
          user_id: userData.id.toString(),
          account_type: 'carrier_delivery',
        },
      });

      return account;
    } catch (error) {
      console.error('Error creating carrier delivery Stripe Connect account:', error);
      throw error;
    }
  }

  /**
   * Get account details and status
   * @param {string} accountId - Stripe Connect account ID
   * @returns {Object} Stripe account object
   */
  static async getAccountDetails(accountId) {
    try {
      const account = await stripe.accounts.retrieve(accountId);
      return account;
    } catch (error) {
      console.error('Error retrieving account details:', error);
      throw error;
    }
  }

  /**
   * Create a transfer with comprehensive logging
   * @param {Object} transferParams - Transfer parameters
   * @returns {Object} Stripe transfer object
   */
  static async createTransferWithLogging(transferParams) {
    try {
      const {
        amount,
        destinationAccountId,
        currency = 'usd',
        metadata = {},
        transferData = {}
      } = transferParams;

      // Prepare request data for logging
      const requestData = {
        amount: amount,
        currency: currency,
        destination: destinationAccountId,
        metadata: metadata,
      };

      // Create transfer
      const transfer = await stripe.transfers.create(requestData);

      // Log the transfer if transferData is provided
      if (transferData.userId && transferData.transfer_type) {
        await this.logTransfer(transfer, requestData, transferData);
      }

      return transfer;
    } catch (error) {
      console.error('Error creating transfer:', error);
      
      // Log failed transfer if transferData is provided
      if (transferParams.transferData && transferParams.transferData.userId && transferParams.transferData.transfer_type) {
        await this.logFailedTransfer(error, requestData, transferParams.transferData);
      }
      
      throw error;
    }
  }

  /**
   * Get transfer details from Stripe
   * @param {string} transferId - Stripe transfer ID
   * @returns {Object} Stripe transfer object
   */
  static async getTransferDetails(transferId) {
    try {
      const transfer = await stripe.transfers.retrieve(transferId);
      return transfer;
    } catch (error) {
      console.error('Error retrieving transfer details:', error);
      throw error;
    }
  }

  /**
   * Update transfer status in database based on Stripe webhook
   * @param {string} transferId - Stripe transfer ID
   * @param {string} status - New status
   */
  static async updateTransferStatus(transferId, status) {
    
    try {
      const { StripeTransfer } = require('../../models');
      
      const transfer = await StripeTransfer.findOne({
        where: { transfer_id: transferId }
      });

      if (transfer) {
        await transfer.update({ status: status });
        console.log(`Transfer status updated: ${transferId} -> ${status}`);
      }
    } catch (error) {
      console.error('Error updating transfer status:', error);
    }
  }

  /**
   * Get all transfers for a user
   * @param {number} userId - User ID
   * @param {Object} options - Query options
   * @returns {Array} Array of transfer records
   */
  static async getUserTransfers(userId, options = {}) {
    try {
      const { StripeTransfer } = require('../../models');
      
      const queryOptions = {
        where: { user_id: userId },
        order: [['created_at', 'DESC']],
        ...options
      };

      return await StripeTransfer.findAll(queryOptions);
    } catch (error) {
      console.error('Error getting user transfers:', error);
      throw error;
    }
  }

  /**
   * Get transfer statistics for a user
   * @param {number} userId - User ID
   * @returns {Object} Transfer statistics
   */
  static async getTransferStatistics(userId) {
    try {
      const { StripeTransfer } = require('../../models');
      const { Op } = require('sequelize');
      
      const transfers = await StripeTransfer.findAll({
        where: { user_id: userId }
      });

      const stats = {
        total_transfers: transfers.length,
        total_amount: 0,
        successful_transfers: 0,
        failed_transfers: 0,
        pending_transfers: 0,
        by_type: {},
        by_status: {}
      };

      transfers.forEach(transfer => {
        stats.total_amount += transfer.amount;
        
        if (transfer.status === 'paid') {
          stats.successful_transfers++;
        } else if (transfer.status === 'failed') {
          stats.failed_transfers++;
        } else if (transfer.status === 'pending') {
          stats.pending_transfers++;
        }

        // Count by type
        stats.by_type[transfer.transfer_type] = (stats.by_type[transfer.transfer_type] || 0) + 1;
        
        // Count by status
        stats.by_status[transfer.status] = (stats.by_status[transfer.status] || 0) + 1;
      });

      return stats;
    } catch (error) {
      console.error('Error getting transfer statistics:', error);
      throw error;
    }
  }

  /**
   * Retrieve a setup intent
   * @param {string} setupIntentId - Stripe setup intent ID
   * @returns {Object} Stripe setup intent object
   */
  static async getSetupIntent(setupIntentId) {
    try {
      const setupIntent = await stripe.setupIntents.retrieve(setupIntentId);
      return setupIntent;
    } catch (error) {
      console.error('Error retrieving setup intent:', error);
      throw error;
    }
  }

  /**
   * Create a generic setup intent for a customer (delivery flow)
   * @param {string} customerId
   * @param {Object} metadata
   */
  static async createCustomerSetupIntent(customerId, metadata = {}) {
    try {
      const setupIntent = await stripe.setupIntents.create({
        customer: customerId,
        payment_method_types: ['card'],
        usage: 'off_session',
        metadata: { context: 'delivery_sender', ...metadata }
      });
      return setupIntent;
    } catch (error) {
      console.error('Error creating customer setup intent:', error);
      throw error;
    }
  }

  /**
   * Ensure a Stripe customer exists for user, creating one if missing
   * @param {Object} user - Sequelize User instance
   * @returns {Promise<string>} stripe customer id
   */
  static async ensureCustomer(user) {
    try {
      if (user.stripe_customer_id) return user.stripe_customer_id;
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { user_id: user.id.toString() }
      });
      await user.update({ stripe_customer_id: customer.id });
      return customer.id;
    } catch (error) {
      console.error('Error ensuring Stripe customer:', error);
      throw error;
    }
  }

  /**
   * Attach a payment method to a customer and optionally set as default
   * @param {string} customerId
   * @param {string} paymentMethodId
   * @param {boolean} setAsDefault
   */
  static async attachPaymentMethodToCustomer(customerId, paymentMethodId, setAsDefault = true) {
    try {
      await stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });
      if (setAsDefault) {
        await stripe.customers.update(customerId, {
          invoice_settings: { default_payment_method: paymentMethodId }
        });
      }
      return { attached: true };
    } catch (error) {
      console.error('Error attaching payment method:', error);
      throw error;
    }
  }

  /**
   * Get customer's default payment method id, if any
   * @param {string} customerId
   * @returns {Promise<string|null>}
   */
  static async getCustomerDefaultPaymentMethod(customerId) {
    try {
      const customer = await stripe.customers.retrieve(customerId);
      const defaultPmId = customer?.invoice_settings?.default_payment_method || null;
      return defaultPmId;
    } catch (error) {
      console.error('Error retrieving customer default payment method:', error);
      throw error;
    }
  }

  /**
   * Charge customer off-session using a saved payment method (immediate capture)
   * @param {string} customerId
   * @param {number} amountCents
   * @param {string|null} paymentMethodId
   * @param {Object} metadata
   */
  static async chargeCustomerOffSession(customerId, amountCents, paymentMethodId = null, metadata = {}) {
    try {
      let pmId = paymentMethodId;
      if (!pmId) {
        pmId = await this.getCustomerDefaultPaymentMethod(customerId);
      }
      if (!pmId) {
        throw new Error('No default payment method found for customer');
      }
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountCents,
        currency: 'usd',
        customer: customerId,
        payment_method: pmId,
        off_session: true,
        confirm: true,
        capture_method: 'automatic',
        metadata
      });
      return paymentIntent;
    } catch (error) {
      console.error('Error charging customer off-session:', error);
      throw error;
    }
  }

  /**
   * Create an ephemeral key for a customer
   * @param {string} customerId - Stripe customer ID
   * @param {string} apiVersion - Stripe API version (optional)
   * @returns {Object} Stripe ephemeral key object
   */
  static async createEphemeralKey(customerId, apiVersion = '2025-08-27.basil') {
    try {
      const ephemeralKey = await stripe.ephemeralKeys.create(
        { customer: customerId },
        { apiVersion }
      );
      return ephemeralKey;
    } catch (error) {
      console.error('Error creating ephemeral key:', error);
      throw error;
    }
  }
}

module.exports = StripeService; 