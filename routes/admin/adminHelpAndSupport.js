const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/helpAndSupport');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

//*********************************** User List *********************/
router.get("/list",authAdminMiddleware,Controller.getHelpAndSupportTickets);


//*********************************** Update User Status Change *********************/
router.post("/change-status",authAdminMiddleware,Controller.changeHelpAndSupportStatus);

module.exports = router;