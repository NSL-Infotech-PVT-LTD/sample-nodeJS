const express = require('express');
const router = express.Router();

const Controller = require('../../controller/user/bankAccounts');
const authMiddleware = require("../../middleware/authMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/****************************** Create Bank Account *****************************/
router.post(
  "/create",
  authMiddleware,
  [
    requiredFieldValidator("country"),
    requiredFieldValidator("bank_name"),
    requiredFieldValidator("account_holder_name"),
    requiredFieldValidator("account_number"),
    requiredFieldValidator("iban"),
    requiredFieldValidator("swift_bic"),
    requiredFieldValidator("routing_code"),
    requiredFieldValidator("bank_address"),
    validate,
  ],
  Controller.createBankAccount
);


/****************************** List My Bank Accounts *****************************/
router.get("/list", authMiddleware, Controller.listMyBankAccounts);

module.exports = router;
