const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/deliveryAgent');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/****************************** All Car Types List *****************************/
router.get('/car-type-list', authMiddleware, Controller.getCarTypesList);

/****************************** Add Car For Rent *****************************/
router.post("/create", authMiddleware, [
    requiredFieldValidator("car_type"),
    requiredFieldValidator("vehicle_name"),
    requiredFieldValidator("vehicle_number"),
    requiredFieldValidator("package_weight"),
    requiredFieldValidator("model_year"), validate], Controller.createDeliveryAgent);

/****************************** Upload Images According to Type *****************************/
router.post('/upload-image', authMiddleware, upload.single('image'), Controller.uploadDeliveryImage);

/****************************** Delete Images From Cloudnary Gallary *****************************/
router.delete('/delete-upload-image', authMiddleware, Controller.deleteUploadedDeliveryImage);

/****************************** Upload Car Document *****************************/
router.post('/upload-document-image', authMiddleware, Controller.uploadDeliveryAgentDocument);

/****************************** Upload Delivery Agent Document *****************************/
router.post('/upload-govtId-document-image', authMiddleware, [
    requiredFieldValidator("delivery_agent_id"), validate], Controller.uploadGovtIdDocument);


/*************************** View Delivery Agent Details ***************************/
router.get("/view/:id", authMiddleware, Controller.getDeliveryAgentDetails);

/*************************** Get All User Delivery Bids ***************************/
router.get("/bidding-list", authMiddleware, Controller.getBiddingRequestList);

/*************************** Get Package Details ***************************/
router.get("/delivery-package-details/:id", authMiddleware, Controller.getPackageDetails);

/*************************** Get Available Online Agents ***************************/
router.get("/request-delivery-details/:id", authMiddleware, Controller.getRequestDeliveryDetails);

/*************************** Get History List ***************************/
router.get("/history-list", authMiddleware, Controller.getHistoryList);

/*************************** Get History Details ***************************/
router.get("/history-detail/:id", authMiddleware, Controller.getPackageHistoryDetails);

/*************************** Get History Details ***************************/
router.get("/running-request-details", authMiddleware, Controller.getRunningRequestDetails);

/*************************** Delivery Agent By Road My Earning List ***************************/
router.get('/my-earning-list', authMiddleware, Controller.getMyEarningList);

/*************************** Delivery Agent By Road My Earning Details ***************************/
router.get('/earning-detials/:id', authMiddleware, Controller.getEarningDetails);

module.exports = router;
