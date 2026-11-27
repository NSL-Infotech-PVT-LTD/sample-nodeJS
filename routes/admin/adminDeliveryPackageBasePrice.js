const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/deliveryPackageBasePrice');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

//*************************** Get Delivery Package Base Price ***************************/
router.get("/details", authAdminMiddleware, Controller.getDeliveryPackageBasePrice);

//*************************** Update Delivery Package Base Price ***************************/
router.post("/update", authAdminMiddleware, Controller.updateDeliveryPackageBasePrice);

module.exports = router;