const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/deliveryAgentByAir');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/****************************** Add Car For Rent *****************************/
router.post("/create", authMiddleware,Controller.createDeliveryAgentByAir);

/****************************** Upload Images According to Type *****************************/
router.post('/upload-image', authMiddleware, upload.single('image'), Controller.uploadDeliveryImage);

/******************** Delete Images From Cloudnary Gallary *************************/
router.delete('/delete-upload-image', authMiddleware, Controller.deleteUploadedDeliveryImage);

/****************************** Upload Car Document *****************************/
router.post('/upload-flight-tickets', authMiddleware, Controller.uploadFlightTickets);

/************************* Upload Delivery Agent Document ***********************/
router.post('/upload-passport-document-image', authMiddleware,[
    requiredFieldValidator("already_exist"),
    requiredFieldValidator("delivery_agent_by_air_id"), validate], Controller.uploadPassportDocument);

/*************************** View Delivery Agent Details ***************************/
router.get("/view/:id", authMiddleware, Controller.getDeliveryAgentByAirDetails);

/*************************** Delivery Agent All Bids List ***************************/
router.get("/my-flight-lists", authMiddleware, Controller.getMyAllFlightList);

/*************************** Delivery Agent All Bids List ***************************/
router.get("/all-flight-bids-list", authMiddleware, Controller.getFlightBidsList);

/*************************** Delivery Agent All Bids List ***************************/
router.get("/flight-bids-details/:id", authMiddleware, Controller.getFlightBidsDetails);

/*************************** Delivery Agent Accept Bid ***************************/
router.post('/accept-flight-bids', authMiddleware,[
    requiredFieldValidator("bid_id"),
    requiredFieldValidator("bid_amount"), validate], Controller.acceptFlightBidsByAgent);
    
/*************************** Delivery Agent Accept Bid ***************************/
router.post('/reject-flight-bids', authMiddleware,[
    requiredFieldValidator("bid_id"), validate], Controller.rejectFlightBidsByAgent);
    
/*************************** Delivery Agent Accept Bid ***************************/
router.get('/all-history-list', authMiddleware, Controller.getHistoryList);

/*************************** Delivery Agent Accept Bid ***************************/
router.get('/my-booking-list', authMiddleware, Controller.getMyBookingList);

/*************************** Parcel Received By Agent ***************************/
router.post('/parcel-received-by-otp', authMiddleware,[
    requiredFieldValidator("delivery_sender_by_air_id"),
    requiredFieldValidator("delivery_agent_by_air_id"),
    requiredFieldValidator("otp"),
    requiredFieldValidator("public_id"), validate], Controller.parcelReceivedByAgent);
    
/*************************** Parcel delivery completed ***************************/
router.post('/parcel-delivery-completed', authMiddleware,[
    requiredFieldValidator("delivery_sender_by_air_id"),
    requiredFieldValidator("delivery_agent_by_air_id"),
    requiredFieldValidator("otp"),
    requiredFieldValidator("public_id"), validate], Controller.parcelDeliveryCompleted);

/*************************** Delivery Agent By Air My Earning List ***************************/
router.get('/my-earning-list', authMiddleware, Controller.getMyEarningList);

/*************************** Delivery Agent By Air My Earning Details ***************************/
router.get('/earning-detials/:id', authMiddleware, Controller.getEarningDetails);

module.exports = router;
