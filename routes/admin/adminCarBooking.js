const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/carBooking');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*********************************** All Car List By*********************/
router.get("/all",authAdminMiddleware,Controller.getOverallCarBookings);

//*********************************** All Car List *********************/
router.get("/list/:id",authAdminMiddleware,Controller.getAllCarBooking);

//*************************** View Car Details ***************************/
router.get("/details/:id", authAdminMiddleware, Controller.getCarBookingDetails);

//*********************************** All Car List By User *********************/
router.get("/list-by-user/:id",authAdminMiddleware,Controller.getAllCarBookingByUser);

module.exports = router;
