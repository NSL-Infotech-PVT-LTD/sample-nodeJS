const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/carTypes');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*********************************** All Car Type List *********************/
router.get("/list",authAdminMiddleware,Controller.getAllCarTypes);

//*********************************** Add Car Type *********************/
router.post("/create",authAdminMiddleware,upload.single('image'),Controller.createCarType);

//*************************** Edit Car Type ***************************/
router.put("/edit/:id", authAdminMiddleware, upload.single('image'), Controller.editCarType);

//*************************** Delete Car Type ***************************/
router.delete("/delete/:id", authAdminMiddleware, Controller.deleteCarType);

//*************************** View Car Type Details ***************************/
router.get("/view/:id", authAdminMiddleware, Controller.getCarTypeDetials);

//*************************** Change Car Type Status ***************************/
router.put("/status/:id", authAdminMiddleware, Controller.changeCarTypeStatus);

//*********************************** Add Car Type *********************/
router.post("/delivery-status",authAdminMiddleware,[
    requiredFieldValidator("car_type_id"),
    requiredFieldValidator("is_for_delivery"), validate],Controller.updateDeliveryStatus);

//*********************************** Change Rental Status *********************/
router.post("/rental-status",authAdminMiddleware,[
    requiredFieldValidator("car_type_id"),
    requiredFieldValidator("is_for_rental"), validate],Controller.updateRentalStatus);

module.exports = router;
