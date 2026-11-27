const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/transactions');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

//****************** Transactions List *********************/
router.get("/list",authAdminMiddleware,Controller.getAllTransactions);


//*************** Transactions Details *********************/
router.get("/details/:id",authAdminMiddleware,Controller.getTransactionDetails);

module.exports = router;