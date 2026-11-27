const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/car');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*********************************** All Car List *********************/
router.get("/list",authAdminMiddleware,Controller.getAllCars);

//*********************************** All Car List By User *********************/
router.get("/list-by-user/:id",authAdminMiddleware,Controller.getAllCarsByUser);

//*************************** Delete Car ***************************/
router.delete("/delete/:id", authAdminMiddleware, Controller.deleteCar);

//*************************** View Car Details ***************************/
router.get("/view/:id", authAdminMiddleware, Controller.getCarDetails);

//*************************** Approved or reject Car Details ***************************/
router.post("/change-status",authAdminMiddleware,Controller.carStatusChange);


module.exports = router;
