const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/cars');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/****************************** All Car Types List *****************************/
router.get('/type-list', authMiddleware, Controller.getAllCarTypes);

/****************************** Upload Images According to Type *****************************/
router.post('/upload-image', authMiddleware, upload.single('image'), Controller.uploadCarImage);

/****************************** Delete Images From Cloudnary Gallary *****************************/
router.delete('/delete-upload-image', authMiddleware, Controller.deleteUploadedCarImage);

/****************************** Add Car For Rent *****************************/
router.post("/create", authMiddleware,[
    requiredFieldValidator("vehicle_name"),
    // requiredFieldValidator("description"),
    requiredFieldValidator("pickup_address"),
    requiredFieldValidator("pickup_latitude"),
    requiredFieldValidator("pickup_longitude"),
    // requiredFieldValidator("vehicle_number"),
    requiredFieldValidator("model_year"),
    requiredFieldValidator("license_plate_no"),
    requiredFieldValidator("car_type"),
    requiredFieldValidator("transmission_type"),
    requiredFieldValidator("fuel_type"),
    requiredFieldValidator("seating_capacity"),
    requiredFieldValidator("trunk_space"),
    // requiredFieldValidator("mileage"),
    requiredFieldValidator("pricing"), validate],Controller.addCarForRent);

/****************************** Upload Car Document *****************************/
router.post('/upload-document-image', authMiddleware, Controller.uploadCarDocument);

/****************************** Edit Car For Rent *****************************/
router.post("/edit", authMiddleware, [
    requiredFieldValidator("car_id"), // This is mandatory for update
    validate ], Controller.editCarForRent);

/****************************** Delete Car For Rent *****************************/
router.delete("/delete/:id", authMiddleware, Controller.deleteCarForRent);

/****************************** My Car List For Rent *****************************/
router.get("/list", authMiddleware, Controller.getMyCarList);

/****************************** My Car List For Rent *****************************/
router.get("/all-list", authMiddleware, Controller.getAllCarList);

/*************************** View Car Details ***************************/
router.get("/view/:id", authMiddleware, Controller.getCarDetails);

/*************************** Booking Request List ***************************/
router.get("/booking-request", authMiddleware, Controller.getCarBookingRequest);

/*************************** Approved Or Reject Booking Request ***************************/
router.post("/approved-reject-booking", authMiddleware, [
    requiredFieldValidator("booking_id"),
    requiredFieldValidator("status"),
    requiredFieldValidator("is_extention_request"),
    validate ], Controller.approvedRejectBookingRequest);

/************************ My Car Booking History List ************************/
router.get("/my-booking-list", authMiddleware, Controller.getMyCarBookingList);

/************************ My Car Booking History List ************************/
router.get("/history", authMiddleware, Controller.getMyCarBookedHistoryList);

/************************ Get Car Booking Details ************************/
router.get("/booking-details/:id", authMiddleware, Controller.getBookingDetails);

/************************ Add Damag e Penalty ************************/
router.post("/add-damage-penalty", authMiddleware, [
    requiredFieldValidator("user_to"),
    requiredFieldValidator("car_booking_id"),
    requiredFieldValidator("damage_review"), validate], Controller.addDamagePenalty);
    
/************************ Allow Payment with security fee refund  ************************/
router.post("/booking-trip-complete", authMiddleware, [
    requiredFieldValidator("car_booking_id"), validate], Controller.bookingTripComplete);

/************************ Cancel Car Booking ************************/
router.post("/cancel-booking/:id", authMiddleware, Controller.cancelCarBooking);

/************************ Booking Trip Start ************************/
router.post("/booking-trip-start", authMiddleware, [
    requiredFieldValidator("otp"),
    requiredFieldValidator("booking_id"), validate], Controller.bookingTripStart);

/***************************  Car My Earning List ***************************/
router.get('/my-earning-list', authMiddleware, Controller.getMyEarningList);

/***************************  Car My Earning Details ***************************/
router.get('/earning-details/:id', authMiddleware, Controller.getEarningDetailsByBooking);

/***************************  Fetch Car Details From VIN Number ***************************/
router.get('/fetch-car-details/:vin_number', Controller.getCarDetailsFromVIN);

module.exports = router;
