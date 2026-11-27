const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/deliverySenderByAir');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

//*************************** Get All Delivery Senders (Paginated List) ***************************/
router.get("/list", authAdminMiddleware, Controller.getAllDeliverySendersByAir);

//*************************** Get Delivery Sender Details By ID ***************************/
router.get("/details/:id", authAdminMiddleware, Controller.getDeliverySenderByAirDetails);

//*************************** Get All Delivery Senders BY User ***************************/
router.get("/list-by-user/:id", authAdminMiddleware, Controller.getDeliverySendersByAirByUser);

module.exports = router;