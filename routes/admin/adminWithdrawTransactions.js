const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/withdrawTransactions');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const multer = require("multer");

// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

/******************* Withdraw Transaction List (Pagination) *************************/
router.get("/list", authAdminMiddleware, Controller.listTransactions);

/******************* Withdraw Transaction Change Status *************************/
router.put("/change-status", authAdminMiddleware, upload.single('attachment'), Controller.changeStatus);

/******************* Withdraw Transaction Details *************************/
router.get("/details/:id", authAdminMiddleware, Controller.withdrawTransactionDetails);

module.exports = router;
