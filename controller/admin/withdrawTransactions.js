require('dotenv').config();
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { WithdrawTransaction, User, BankAccount, DeviceToken } = require('../../models');
const firebaseService = require('../../config/services/firebaseService');
const { Op } = require("sequelize");

const cloudinary = require("cloudinary").v2;
// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * GET /list
 * Query Params: page, limit, status
 */
async function listTransactions(req, res) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    const { status, user_name } = req.query;

    const whereClause = {};
    if (status) whereClause.status = status;

    // Build include for User with optional name filter
    const userInclude = {
      model: User,
      as: "user",
      attributes: ["id", "name", "email", "profileimage"],
      required: false, // will flip to true if searching by name
    };

    if (user_name && user_name.trim()) {
      userInclude.where = {
        name: { [Op.like]: `%${user_name.trim()}%` }, // for Postgres use Op.iLike
      };
      userInclude.required = true; // makes the join filter the results
    }

    const { count, rows } = await WithdrawTransaction.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [["created_at", "DESC"]],
      include: [userInclude],
      distinct: true, // important when using include (prevents inflated count)
    });

    return successResponse(
      res,
      {
        currentPage: page,
        perPage: limit,
        totalRecords: count,
        totalPages: Math.ceil(count / limit),
        results: rows,
      },
      200
    );
  } catch (error) {
    console.error("List Transactions Error:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**
 * PUT /update-status
 * Body: { id, status, attachment, description }
 */
async function changeStatus(req, res) {
  try {
    const { id, status, description } = req.body;
    let { attachment } = req.body;

    if (!id) {
      return errorResponse(res, "Transaction ID is required", 422);
    }

    if (!['pending', 'approved', 'rejected', 'completed'].includes(status)) {
      return errorResponse(res, "Invalid status", 422);
    }

    // Handle File Upload if present
    if (req.file) {
      try {
        const result = await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            { resource_type: 'auto', folder: 'withdraw_attachments' },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          );
          uploadStream.end(req.file.buffer);
        });
        attachment = result.secure_url;
      } catch (uploadError) {
        console.error("Cloudinary upload error:", uploadError);
        return errorResponse(res, "File upload failed", 500);
      }
    }

    // Validation: if status is rejected/completed, attachment and description are required
    if (['rejected', 'completed'].includes(status)) {
      if (!attachment) {
        return errorResponse(res, "Attachment is required for this status", 422);
      }
      if (!description) {
        return errorResponse(res, "Description is required for this status", 422);
      }
    }

    const transaction = await WithdrawTransaction.findByPk(id);
    if (!transaction) {
      return errorResponse(res, "Transaction not found", 404);
    }

    transaction.status = status;
    if (attachment) transaction.attachment = attachment;
    if (description) transaction.description = description;

    await transaction.save();

    // --- Push Notification Logic ---
    try {
      const userTokens = await DeviceToken.findAll({
        where: { user_id: transaction.user_id },
        attributes: ['device_token']
      });

      if (userTokens.length > 0) {
        const tokens = userTokens.map(t => t.device_token);
        let notificationTitle = "";
        let notificationBody = "";

        if (status === 'approved') {
          notificationTitle = "Withdrawal Approved";
          notificationBody = "Withdrawal request is approved and you will receive the payment within 24 hours.";
        } else if (status === 'rejected') {
          notificationTitle = "Withdrawal Rejected";
          notificationBody = "Your withdrawal request has been rejected.";
        } else if (status === 'completed') {
          notificationTitle = "Payment Completed";
          notificationBody = "Payment complete, payment sent to you account successfully.";
        }

        if (notificationTitle && notificationBody) {
          const notificationData = {
            action: 'withdraw_status',
            status: status,
            transaction_id: id,
            timestamp: new Date().toISOString()
          };

          await firebaseService.sendToMultipleDevices(
            tokens,
            {
              title: notificationTitle,
              body: notificationBody
            },
            notificationData,
            'withdraw_status', // action type
            transaction.user_id
          );
        }
      }
    } catch (notifyError) {
      console.error("Notification Error:", notifyError);
      // Don't fail the request if notification fails, just log it
    }

    return successResponse(
      res,
      { message: "Transaction status updated successfully", transaction },
      200
    );
  } catch (error) {
    console.error("Change Status Error:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


async function withdrawTransactionDetails(req, res) {
  try {

    const transactionId = parseInt(req.params.id, 10);
    if (!transactionId) return errorResponse(res, "Valid Transaction ID is required", 422);

    const transaction = await WithdrawTransaction.findOne({
      where: { id: transactionId },
      include: [
        { model: User, as: "user", attributes: ["id", "name", "email", "profileimage"] },
        { model: BankAccount, as: "bankAccount" },
      ],
    });

    if (!transaction) return errorResponse(res, "Transaction not found", 404);

    return successResponse(res, { transaction }, 200);

  } catch (error) {
    console.error("Withdraw Transaction Details Error:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


module.exports = {
  listTransactions,
  changeStatus,
  withdrawTransactionDetails,
};
