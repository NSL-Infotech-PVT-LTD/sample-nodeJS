const express = require('express');
const router = express.Router();

const Controller = require('../../controller/user/withdrawTransactions');
const authMiddleware = require("../../middleware/authMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

/******************** Create Withdraw Request *****************************/
router.post( "/create", authMiddleware,[
    requiredFieldValidator("bank_account_id"),
    requiredFieldValidator("amount"),
    validate,], Controller.createWithdrawTransaction );

/******************* List My Withdraw Transactions (Pagination) *************************/
router.get("/list", authMiddleware, Controller.listMyWithdrawTransactions);


/******************* Withdraw Transaction Details *************************/
router.get("/details/:id", authMiddleware, Controller.withdrawTransactionDetails);

module.exports = router;
