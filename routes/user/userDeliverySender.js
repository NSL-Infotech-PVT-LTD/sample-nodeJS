const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/deliverySender');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');


/****************************** Add Car For Rent *****************************/
router.post("/create", authMiddleware,[
    requiredFieldValidator("pickup_from_address"),
    requiredFieldValidator("pickup_from_latitude"),
    requiredFieldValidator("pickup_from_longitude"),
    requiredFieldValidator("pickup_phone_no"),
    // requiredFieldValidator("pickup_email_id"),
    requiredFieldValidator("pickup_enter_name"),
    requiredFieldValidator("deliver_to_address"),
    requiredFieldValidator("deliver_to_longitude"),
    requiredFieldValidator("deliver_phone_no"),
    requiredFieldValidator("deliver_email_id"),
    requiredFieldValidator("deliver_enter_name"),
    requiredFieldValidator("package_weight"),
    requiredFieldValidator("package_instructions"),
    requiredFieldValidator("offer_fare_amount"), validate],Controller.createDeliverySenderRequest);

// Stripe: attach payment method to customer
router.post('/payment/attach-method', authMiddleware, [
  requiredFieldValidator('payment_method_id'), validate
], Controller.attachPaymentMethodForDelivery);

/************************ Upload Images According to Type ***********************/
router.post('/upload-image', authMiddleware, upload.single('image'), Controller.uploadPackageImage);

/********************** Delete Images From Cloudnary Gallary *********************/
router.delete('/delete-upload-image', authMiddleware, Controller.deleteUploadedDeliveryImage);

/*************************** Get Available Online Agents ***************************/
router.get("/view-detail/:id", authMiddleware,Controller.getDeliverySenderDetails);

/*************************** Get All User Delivery Bids ***************************/
router.get("/bidding-list", authMiddleware, Controller.getBiddingRequestList);
    
/*************************** Cancel Delivery Request ***************************/
router.post('/calculateDeliveryDistance', authMiddleware, [
  requiredFieldValidator("pickup_latitude"),
  requiredFieldValidator("pickup_longitude"),
  requiredFieldValidator("deliver_latitude"),
  requiredFieldValidator("deliver_longitude"), validate ], Controller.  calculateDeliveryDistance);
  

/*************************** Cancel Delivery Request ***************************/
router.post('/package-base-price', authMiddleware, [
  requiredFieldValidator("package_weight"),
  requiredFieldValidator("pickup_latitude"),
  requiredFieldValidator("pickup_longitude"),
  requiredFieldValidator("deliver_latitude"),
  requiredFieldValidator("deliver_longitude"), validate ], Controller.getPackageBasePrice);

/*************************** Get Request Package Details with OTP ***************************/
router.get("/request-package-details/:id", authMiddleware,Controller.getDeliveryRequestPackageDetails);

/*************************** Get History List ***************************/
router.get("/history-list", authMiddleware,Controller.getHistoryList);

/*************************** Get History Details ***************************/
router.get("/history-detail/:id", authMiddleware,Controller.getPackageHistoryDetails);

/*************************** Get History Details ***************************/
router.get("/running-request-details", authMiddleware,Controller.getRunningRequestDetails);

module.exports = router;
