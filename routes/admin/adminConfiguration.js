const express = require("express");
const router = express.Router();
const Controller = require('../../controller/admin/configuration');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

//*************************** Get Admin Configuration Details ***************************/
router.get("/details", authAdminMiddleware, Controller.getConfigurationDetails);

//*************************** Update Admin Configuration ***************************/
router.post("/update", authAdminMiddleware, Controller.updateConfigurationDetails);

module.exports = router;