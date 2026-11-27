const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const { User, CarBooking, StripeTransfer } = require('../../models');

/**
 * Create a transfer to a user's Stripe account
 */
async function createTransfer(req, res) {
  try {
    const userId = req.user.id;
    const { 
      destination_user_id, 
      amount, 
      transfer_type, 
      booking_id, 
      payment_intent_id,
      currency = 'usd',
      metadata = {}
    } = req.body;

    // Validate required fields
    if (!destination_user_id || !amount || !transfer_type) {
      return errorResponse(res, 'destination_user_id, amount, and transfer_type are required', 422);
    }

    // Validate transfer type
    const validTransferTypes = ['car_listing', 'carrier_delivery', 'commission', 'refund'];
    if (!validTransferTypes.includes(transfer_type)) {
      return errorResponse(res, 'Invalid transfer_type. Must be one of: car_listing, carrier_delivery, commission, refund', 422);
    }

    // Get destination user
    const destinationUser = await User.findByPk(destination_user_id);
    if (!destinationUser) {
      return errorResponse(res, 'Destination user not found', 404);
    }

    // Determine which Stripe account to use based on transfer type
    let destinationAccountId;
    if (transfer_type === 'car_listing') {
      destinationAccountId = destinationUser.stripe_customer_id;
    } else if (transfer_type === 'carrier_delivery') {
      destinationAccountId = destinationUser.carrier_delivery_stripe_account_id;
    } else {
      return errorResponse(res, 'Invalid transfer type for this operation', 422);
    }

    if (!destinationAccountId) {
      return errorResponse(res, `Destination user does not have a ${transfer_type} Stripe account`, 404);
    }

    // Validate booking if provided
    if (booking_id) {
      const booking = await CarBooking.findByPk(booking_id);
      if (!booking) {
        return errorResponse(res, 'Booking not found', 404);
      }
    }

    // Prepare transfer data for logging
    const transferData = {
      userId: destination_user_id,
      transfer_type: transfer_type,
      bookingId: booking_id || null,
      paymentIntentId: payment_intent_id || null,
      metadata: {
        ...metadata,
        source_user_id: userId,
        transfer_type: transfer_type
      }
    };

    // Create transfer with logging
    const transfer = await StripeService.createTransferWithLogging({
      amount: Math.round(parseFloat(amount) * 100), // Convert to cents
      destinationAccountId,
      currency,
      metadata: {
        ...metadata,
        source_user_id: userId.toString(),
        transfer_type: transfer_type,
        booking_id: booking_id?.toString() || null,
        payment_intent_id: payment_intent_id || null
      },
      transferData
    });

    return successResponse(res, {
      message: 'Transfer created successfully',
      transfer: {
        id: transfer.id,
        amount: transfer.amount,
        currency: transfer.currency,
        status: transfer.status,
        destination: transfer.destination,
        created: transfer.created
      }
    });

  } catch (error) {
    console.error('Error creating transfer:', error);
    return errorResponse(res, 'Failed to create transfer', 500);
  }
}

/**
 * Get transfer history for the authenticated user
 */
async function getTransferHistory(req, res) {
  try {
    const userId = req.user.id;
    const { 
      page = 1, 
      limit = 10, 
      status, 
      transfer_type,
      start_date,
      end_date
    } = req.query;

    const offset = (page - 1) * limit;
    const whereClause = { user_id: userId };

    // Add filters
    if (status) {
      whereClause.status = status;
    }
    if (transfer_type) {
      whereClause.transfer_type = transfer_type;
    }
    if (start_date || end_date) {
      whereClause.created_at = {};
      if (start_date) {
        whereClause.created_at.$gte = new Date(start_date);
      }
      if (end_date) {
        whereClause.created_at.$lte = new Date(end_date);
      }
    }

    const transfers = await StripeTransfer.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: CarBooking,
          as: 'booking',
          attributes: ['id', 'pickup_date', 'return_date', 'total_amount']
        }
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset: offset
    });

    const totalPages = Math.ceil(transfers.count / limit);

    return successResponse(res, {
      transfers: transfers.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_records: transfers.count,
        records_per_page: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Error getting transfer history:', error);
    return errorResponse(res, 'Failed to get transfer history', 500);
  }
}

/**
 * Get transfer statistics for the authenticated user
 */
async function getTransferStatistics(req, res) {
  try {
    const userId = req.user.id;
    const stats = await StripeService.getTransferStatistics(userId);

    return successResponse(res, {
      message: 'Transfer statistics retrieved successfully',
      statistics: stats
    });

  } catch (error) {
    console.error('Error getting transfer statistics:', error);
    return errorResponse(res, 'Failed to get transfer statistics', 500);
  }
}

/**
 * Get details of a specific transfer
 */
async function getTransferDetails(req, res) {
  try {
    const userId = req.user.id;
    const { transfer_id } = req.params;

    const transfer = await StripeTransfer.findOne({
      where: { 
        transfer_id: transfer_id,
        user_id: userId
      },
      include: [
        {
          model: CarBooking,
          as: 'booking',
          attributes: ['id', 'pickup_date', 'return_date', 'total_amount']
        }
      ]
    });

    if (!transfer) {
      return errorResponse(res, 'Transfer not found', 404);
    }

    return successResponse(res, {
      message: 'Transfer details retrieved successfully',
      transfer: transfer
    });

  } catch (error) {
    console.error('Error getting transfer details:', error);
    return errorResponse(res, 'Failed to get transfer details', 500);
  }
}

/**
 * Get all transfers (admin function)
 */
async function getAllTransfers(req, res) {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      transfer_type,
      user_id,
      start_date,
      end_date
    } = req.query;

    const offset = (page - 1) * limit;
    const whereClause = {};

    // Add filters
    if (status) {
      whereClause.status = status;
    }
    if (transfer_type) {
      whereClause.transfer_type = transfer_type;
    }
    if (user_id) {
      whereClause.user_id = user_id;
    }
    if (start_date || end_date) {
      whereClause.created_at = {};
      if (start_date) {
        whereClause.created_at.$gte = new Date(start_date);
      }
      if (end_date) {
        whereClause.created_at.$lte = new Date(end_date);
      }
    }

    const transfers = await StripeTransfer.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email']
        },
        {
          model: CarBooking,
          as: 'booking',
          attributes: ['id', 'pickup_date', 'return_date', 'total_amount']
        }
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset: offset
    });

    const totalPages = Math.ceil(transfers.count / limit);

    return successResponse(res, {
      transfers: transfers.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_records: transfers.count,
        records_per_page: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Error getting all transfers:', error);
    return errorResponse(res, 'Failed to get all transfers', 500);
  }
}

/**
 * Update transfer status (admin function)
 */
async function updateTransferStatus(req, res) {
  try {
    const { transfer_id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'in_transit', 'paid', 'failed', 'canceled'];
    if (!validStatuses.includes(status)) {
      return errorResponse(res, 'Invalid status. Must be one of: pending, in_transit, paid, failed, canceled', 422);
    }

    const transfer = await StripeTransfer.findOne({
      where: { transfer_id: transfer_id }
    });

    if (!transfer) {
      return errorResponse(res, 'Transfer not found', 404);
    }

    await transfer.update({ status: status });

    return successResponse(res, {
      message: 'Transfer status updated successfully',
      transfer: {
        id: transfer.transfer_id,
        status: transfer.status,
        updated_at: transfer.updated_at
      }
    });

  } catch (error) {
    console.error('Error updating transfer status:', error);
    return errorResponse(res, 'Failed to update transfer status', 500);
  }
}

module.exports = {
  createTransfer,
  getTransferHistory,
  getTransferStatistics,
  getTransferDetails,
  getAllTransfers,
  updateTransferStatus
}; 