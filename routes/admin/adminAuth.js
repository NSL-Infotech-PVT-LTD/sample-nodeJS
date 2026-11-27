const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/auth');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');


//*********************************** Admin *********************/
router.post("/login", Controller.login);

//**************************************Admin logout***********************/
router.post("/logout", authAdminMiddleware, Controller.logout);

// *********************************** Admin device token *********************/
router.post("/save-device-token", authAdminMiddleware, Controller.saveDeviceToken);

module.exports = router;
