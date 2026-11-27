const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/deliverySenderByAir');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');


/*************************** Get All Available Flights Agents ***************************/
router.get("/all-available-flights", authMiddleware,Controller.allAvailableFlights);

/*************************** Get Available Online Agents ***************************/
router.get("/available-flight-details", authMiddleware,Controller.getAvailableFlightDetails);

/**************************** Add Delivery Sender By Air ****************************/
router.post("/create", authMiddleware,[
    requiredFieldValidator("assigned_agent_flight_id"),
    requiredFieldValidator("sender_name"),
    requiredFieldValidator("sender_phone_no"),
    requiredFieldValidator("sender_email_id"),
    requiredFieldValidator("receiver_name"),
    requiredFieldValidator("receiver_phone_no"),
    requiredFieldValidator("receiver_email_id"),
    requiredFieldValidator("package_weight"),
    requiredFieldValidator("offer_fare_amount"),
    requiredFieldValidator("package_instructions"), validate],Controller.createDeliverySenderRequest);

/****************************** Update Payment Bid Amount For Delivery *****************************/
router.post('/bid-amount', authMiddleware, [
  requiredFieldValidator('delivery_sender_by_air_id'),
  requiredFieldValidator('bid_amount'), validate ], Controller.paymentBidAmountForDelivery);
  
/****************************** Update Payment Bid Amount For Delivery *****************************/
router.post('/get-setup-intent', authMiddleware, Controller.getSetupIntent);

// Stripe: attach payment method to customer
router.post('/payment/attach-method', authMiddleware, [
  requiredFieldValidator('payment_method_id'), validate
], Controller.attachPaymentMethodForDelivery);

/************************ Upload Images According to Type ***********************/
router.post('/upload-image', authMiddleware, upload.single('image'), Controller.uploadPackageImage);

/********************** Delete Images From Cloudnary Gallary *********************/
router.delete('/delete-upload-image', authMiddleware, Controller.deleteUploadedDeliveryImage);

/*************************** Get Delivery Sender By Air Details ***************************/
router.get("/view-detail/:id", authMiddleware,Controller.getDeliverySenderByAirDetails);

/*************************** Get Delivery Sender By Air Details ***************************/
router.get("/bid-detail/:id", authMiddleware,Controller.getFlightBidsDetails);

/*************************** Cancel Delivery Request ***************************/
router.post('/calculateDeliveryDistance', authMiddleware, [
  requiredFieldValidator("pickup_latitude"),
  requiredFieldValidator("pickup_longitude"),
  requiredFieldValidator("deliver_latitude"),
  requiredFieldValidator("deliver_longitude"), validate ], Controller.calculateAirDistance);
  

/*************************** Cancel Delivery Request ***************************/
router.post('/package-base-price', authMiddleware, [
  requiredFieldValidator("package_weight"),
  requiredFieldValidator("pickup_latitude"),
  requiredFieldValidator("pickup_longitude"),
  requiredFieldValidator("deliver_latitude"),
  requiredFieldValidator("deliver_longitude"), validate ], Controller.getPackageBasePrice);

/*************************** Cancel Delivery Request ***************************/
router.post('/send-request-to-agent', authMiddleware, [
  requiredFieldValidator("delivery_sender_by_air_id"),
  requiredFieldValidator("delivery_agent_by_air_id"),
  requiredFieldValidator("bid_amount"), validate ], Controller.sendRequestToAgent);

/*************************** Get All User Delivery Bids ***************************/
router.get("/bidding-list", authMiddleware, Controller.getBiddingRequestList);
    
/*************************** Delivery Sender Booking List ***************************/
router.get('/my-booking-list', authMiddleware, Controller.getMyBookingList);

/*************************** My History List ***************************/
router.get('/my-history-list', authMiddleware, Controller.getMyHistoryList);

/*************************** Delivery Agent Accept Bid ***************************/
router.post('/accept-reject-flight-bids', authMiddleware,[
    requiredFieldValidator("bid_id"),
    requiredFieldValidator("status"), validate], Controller.respondToBidBySender);
    
/*************************** Delivery Agent Accept Bid ***************************/
router.post('/cancel-flight-booking-parcel', authMiddleware,[
    requiredFieldValidator("delivery_sender_by_air_id"), validate], Controller.cancelFlightBookingParcel);
    

module.exports = router;
