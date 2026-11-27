require('dotenv').config();

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { WithdrawTransaction, BankAccount, EarningHistory, User } = require('../../models');
const { Op } = require('sequelize');

/**
 * POST /create
 * Body: { amount, bank_account_id }  -> amount in cents (integer)
 */
async function createWithdrawTransaction(req, res) {
  try {
    const user_id = req.user.id;
    const { amount, bank_account_id } = req.body;

    // amount validations
    const amt = parseInt(amount, 10);
    if (!amt || isNaN(amt) || amt <= 0) {
      return errorResponse(res, 'amount must be a positive integer (in cents)', 422);
    }

    // bank_account_id validations
    const bankId = parseInt(bank_account_id, 10);
    if (!bankId || isNaN(bankId) || bankId <= 0) {
      return errorResponse(res, 'bank_account_id must be a valid integer', 422);
    }

    // Check bank account belongs to this user
    const bank = await BankAccount.findOne({
      where: { id: bankId, user_id },
    });
    if (!bank) {
      return errorResponse(res, 'Bank account not found or not owned by user', 422);
    }

    // Optional: block multiple pending requests
    // const pendingCount = await WithdrawTransaction.count({
    //   where: { user_id, status: 'pending' }
    // });
    // if (pendingCount > 0) {
    //   return errorResponse(res, "You already have a pending withdraw request", 422);
    // }

    const withdraw = await WithdrawTransaction.create({
      user_id,
      bank_account_id: bankId,
      amount: amt,
      status: 'pending',
    });

    return successResponse(
      res,
      { message: 'Withdraw request created successfully', withdraw },
      201
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**
 * GET /list?page=1&limit=10&status=pending
 *
 * totalBalance (in cents) is calculated as:
 *   SUM(earning_histories.net_amount where status='paid')
 * - SUM(withdraw_transactions.amount where status in ['approved','completed'])
 *
 * If you want pending to reserve funds, include 'pending' in the withdraw status list.
 */
async function listMyWithdrawTransactions(req, res) {
  try {
    const user_id = req.user.id;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    const { status } = req.query;

    const whereClause = { user_id };
    if (status) whereClause.status = status;

    const { count, rows } = await WithdrawTransaction.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [['created_at', 'DESC']],
    });

    // 1) Total earned (paid) from earning_histories
    const totalEarned = await EarningHistory.sum('amount', {
      where: {
        user_id,
        status: { [Op.in]: ['paid', 'pending'] }, // ✅ valid statuses
      },
    });

    // 2) Total withdrawn/reserved from withdraw_transactions
    // IMPORTANT: withdraw status enum is: pending, approved, rejected, completed
    const totalWithdrawn = await WithdrawTransaction.sum('amount', {
      where: {
        user_id,
        status: { [Op.in]: ['approved', 'completed'] }, // ✅ valid statuses
      },
    });

    const earned = Number(totalEarned || 0) / 100;
    const withdrawn = Number(totalWithdrawn || 0);
    const totalBalance = earned - withdrawn;

    return successResponse(
      res,
      {
        currentPage: page,
        perPage: limit,
        totalRecords: count,
        totalPages: Math.ceil(count / limit),
        totalBalance, // cents
        results: rows,
      },
      200
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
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

    return successResponse(res, transaction, 200);

  } catch (error) {
    console.error("Withdraw Transaction Details Error:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


module.exports = {
  createWithdrawTransaction,
  listMyWithdrawTransactions,
  withdrawTransactionDetails,
};
