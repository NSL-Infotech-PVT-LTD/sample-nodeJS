const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/commissionPercentage');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*************************** Get Admin Commission Percentage Details ***************************/
router.get("/details", authAdminMiddleware, Controller.getadminCommissionPercentageDetails);

//*************************** Get Admin Commission Percentage Details ***************************/
router.post("/update", authAdminMiddleware, Controller.updateCommissionPercentage);

module.exports = router;
