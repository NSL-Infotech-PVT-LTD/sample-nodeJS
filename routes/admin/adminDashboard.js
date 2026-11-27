const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/dashboard');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

//*********************************** User List *********************/
router.get("/details",authAdminMiddleware,Controller.allDetails);
router.get("/user-count-for-bar",authAdminMiddleware,Controller.userCountWithFilter);


module.exports = router;
