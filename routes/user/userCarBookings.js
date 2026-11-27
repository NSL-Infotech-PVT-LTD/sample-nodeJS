const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/carBookings');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/****************************** My Car List For Rent *****************************/
router.get("/all-car-list", authMiddleware, Controller.getAllCarList);

/************************ Nearby Cars ************************/
router.get("/nearby-cars", authMiddleware, Controller.getNearbyCars);


//*************************** View Car Details ***************************/
router.get("/view/:id", authMiddleware, Controller.getCarDetails);

//*************************** Book Car For Rent ***************************/
router.post("/create", authMiddleware,[
    requiredFieldValidator("car_id"), 
    requiredFieldValidator("pickup_datetime"), 
    requiredFieldValidator("drop_datetime"), 
    requiredFieldValidator("address_name"), 
    requiredFieldValidator("address_latitude"), 
    requiredFieldValidator("address_longitude"), 
    requiredFieldValidator("rental_price"), 
    requiredFieldValidator("security_deposit"),
    requiredFieldValidator("timezone"),
    requiredFieldValidator("driving_license_no"),
    requiredFieldValidator("calculated_price_json"),
    requiredFieldValidator("payment_price"), validate], Controller.createBooking);

/************************ Confirm Setup Intent and Create Payment Intents ************************/
router.post("/confirm-payment", authMiddleware, [
    requiredFieldValidator("booking_id"), 
    requiredFieldValidator("payment_method_id"), validate], Controller.confirmSetupIntentAndCreatePayments);
    
/************************ My Booking Car List For Rent ************************/
router.get("/my-booking-list", authMiddleware, Controller.getBookingsList);

//*************************** Book Car For Rent ***************************/
router.post("/add-extension-drop-datetime", authMiddleware,[
    requiredFieldValidator("booking_id"), 
    requiredFieldValidator("extension_drop_datetime"), validate], Controller.extensionRequest);

/************************ Cancel My Car Booking ************************/
router.post("/cancel/:id", authMiddleware, Controller.cancelMyBooking);

/************************ Get Car Booking Details ************************/
router.get("/details/:id", authMiddleware, Controller.getBookingDetails);

/************************ My Booking History List ************************/
router.get("/history", authMiddleware, Controller.getBookingHistoryList);

/************************ Trip Complete ************************/
router.post("/trip-complete", authMiddleware, [
    requiredFieldValidator("booking_id"), 
    requiredFieldValidator("complete_drop_datetime"), validate], Controller.tripComplete);


    
/************************ Check Availability And Calculate Car Booking Prices ************************/
router.post("/available-dates-price", authMiddleware, [
    requiredFieldValidator("car_id"), 
    requiredFieldValidator("pickup_datetime"), 
    requiredFieldValidator("drop_datetime"), 
    requiredFieldValidator("timezone"), validate], Controller.checkAvailabilityAndCalculatePrice);
    
    
/************************ My Favourite Cars List ************************/
// router.post("/favourite-list", authMiddleware, [
//     requiredFieldValidator("booking_id"), 
//     requiredFieldValidator("complete_drop_datetime"), validate], Controller.myFavouriteCarsList);


module.exports = router;
