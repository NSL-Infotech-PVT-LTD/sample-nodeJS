require('dotenv').config();

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { BankAccount } = require('../../models');
const { Op } = require('sequelize');

/**
 * POST /user/bank-account/create
 * Body:
 *  country, bank_name, account_holder_name, account_number, iban, swift_bic, routing_code, bank_address, is_default
 */
async function createBankAccount(req, res) {
  try {
    const user_id = req.user.id;

    const {
      country,
      bank_name,
      account_holder_name,
      account_number,
      iban,
      swift_bic,
      routing_code,
      bank_address,
      is_default, // optional
    } = req.body;

    // Extra safety (trim + required)
    const requiredFields = [
      { key: "country", value: country },
      { key: "bank_name", value: bank_name },
      { key: "account_holder_name", value: account_holder_name },
      { key: "account_number", value: account_number },
      { key: "iban", value: iban },
      { key: "swift_bic", value: swift_bic },
      { key: "routing_code", value: routing_code },
      { key: "bank_address", value: bank_address },
    ];

    for (const f of requiredFields) {
      if (!f.value || String(f.value).trim() === "") {
        return errorResponse(res, `${f.key} is required`, 422);
      }
    }

    // If setting default, unset all previous defaults
    const t = await BankAccount.sequelize.transaction();
    try {
      if (is_default === "1") {
        await BankAccount.update(
          { is_default: "0" },
          { where: { user_id }, transaction: t }
        );
      }

      const bankAccount = await BankAccount.create(
        {
          user_id,
          country: String(country).trim(),
          bank_name: String(bank_name).trim(),
          account_holder_name: String(account_holder_name).trim(),
          account_number: String(account_number).trim(),
          iban: String(iban).trim(),
          swift_bic: String(swift_bic).trim(),
          routing_code: String(routing_code).trim(),
          bank_address: String(bank_address).trim(),
          is_default: is_default === "1" ? "1" : "0",
          status: "active",
        },
        { transaction: t }
      );

      await t.commit();

      return successResponse(
        res,
        { message: "Bank account created successfully", bankAccount },
        201
      );
    } catch (err) {
      await t.rollback();
      throw err;
    }
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**
 * GET /user/bank-account/list
 * Query optional: status=active/inactive
 */
async function listMyBankAccounts(req, res) {
  try {
    const user_id = req.user.id;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    const { status } = req.query;

    const whereClause = { user_id };
    if (status) whereClause.status = status;

    const { count, rows } = await BankAccount.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      order: [
        ['is_default', 'DESC'],
        ['createdAt', 'DESC'],
      ],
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
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  createBankAccount,
  listMyBankAccounts,
};
