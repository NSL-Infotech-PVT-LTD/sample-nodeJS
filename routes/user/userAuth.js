const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/auth');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const cloudinary = require("cloudinary").v2;
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });
// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const { requiredFieldValidator, validate } = require('../../config/services/validations');

/*********************************** Auth Api's *****************************/

/**************** Sign-Up-User *************/
router.post("/signUp", [
    requiredFieldValidator("name"),
    requiredFieldValidator("email"),
    requiredFieldValidator("password"),
    requiredFieldValidator("confirmPassword"),
    requiredFieldValidator("phone_no"),
    requiredFieldValidator("is_agree"),
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.signUp);

/**************** Resend Otp-User Or ForgotPassword *************/
router.post("/resendOtp", [
    requiredFieldValidator("email"), validate], Controller.resendOtp);

/**************** Verify-User *************/
router.post("/verifyUser", [
    requiredFieldValidator("email"),
    requiredFieldValidator("otp"), validate], Controller.verifyUser);

/**************** Login-User *************/
router.post("/login", [
    requiredFieldValidator("email"),
    requiredFieldValidator("password"),
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.login);

/**************** Logout-User *************/
router.post("/logout", authMiddleware, [
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.logout);

/**************** Login-Register-User with google *************/
router.post("/login-register/google", [
    requiredFieldValidator("google_id"),
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.registerORLoginUsingGoogle);

/**************** Login-Register-User with Apple IOS *************/
router.post("/login-register/apple", [
    requiredFieldValidator("apple_id"),
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.registerORLoginUsingApple);

/**************** Reset Password-User *************/
router.post("/reset-password", [
    requiredFieldValidator("email"),
    requiredFieldValidator("password"),
    requiredFieldValidator("device_type"),
    requiredFieldValidator("device_token"), validate], Controller.resetPassword);

/**************** Change Password-User *************/
router.post("/change-password", authMiddleware, [
    requiredFieldValidator("oldPassword"),
    requiredFieldValidator("password"),
    requiredFieldValidator("confirmPassword"), validate], Controller.changePassword);

/**************** User Profile *************/
router.get("/profile", authMiddleware, Controller.getProfile);

/**************** User Profile by id  *************/
router.get("/users/:id", authMiddleware, Controller.getProfileById);

/**************** Edit User Profile *************/
router.post("/edit-profile", authMiddleware, upload.single("profileimage"), Controller.editProfile);

/**************** Add User Govt ID To Verify Profile *************/
router.post(
    "/verify-user-govt-id",
    authMiddleware,
    upload.fields([
        { name: "govt_id_front_image", maxCount: 1 },
        { name: "govt_id_back_image", maxCount: 1 }
    ]),
    Controller.verifyGovtId
);

/**************** Add User Govt ID To Verify Profile *************/
router.post('/upload-govt-passport-image', authMiddleware, upload.single('image'), Controller.uploadGovtPassportImage);

/**************** Edit User Location *************/
router.post("/update-user-govt-passport", authMiddleware, [
    requiredFieldValidator("govt_id_type"),
    requiredFieldValidator("govt_id_number"),
    requiredFieldValidator("govt_id_front_image"),
    requiredFieldValidator("govt_id_back_image"), validate], Controller.updateUserGovtPassport);

/**************** Uploaded Images In Cloudnary Not In Db *************/
router.delete("/unuploaded-images", Controller.deleteAllUnuploadedImagesFromCloudinary);

/**************** Edit User Location *************/
router.post("/change-Location", authMiddleware, [
    requiredFieldValidator("address"),
    requiredFieldValidator("longitude"),
    requiredFieldValidator("latitude"), validate], Controller.changeUserLocation);

/**************** Create Car Listing Stripe Connect Account *************/
router.post("/create-car-listing-stripe-account", authMiddleware, Controller.createCarListingStripeAccount);

/**************** Create Carrier Delivery Stripe Connect Account *************/
router.post("/create-carrier-delivery-stripe-account", authMiddleware, Controller.createCarrierDeliveryStripeAccount);

/**************** Get Car Listing Stripe Account Status *************/
router.get("/car-listing-stripe-account-status", authMiddleware, Controller.getCarListingAccountStatus);

/**************** Get Carrier Delivery Stripe Account Status *************/
router.get("/carrier-delivery-stripe-account-status", authMiddleware, Controller.getCarrierDeliveryAccountStatus);

/**************** Generate Car Listing Account Link *************/
router.post("/generate-car-listing-account-link", authMiddleware, Controller.generateCarListingAccountLink);

/**************** Generate Carrier Delivery Account Link *************/
router.post("/generate-carrier-delivery-account-link", authMiddleware, Controller.generateCarrierDeliveryAccountLink);

/**************** Generate Car Listing Account Link with Custom URLs *************/
router.post("/generate-car-listing-account-link-custom", authMiddleware, Controller.generateCarListingAccountLinkWithCustomUrls);

/**************** Generate Carrier Delivery Account Link with Custom URLs *************/
router.post("/generate-carrier-delivery-account-link-custom", authMiddleware, Controller.generateCarrierDeliveryAccountLinkWithCustomUrls);

/**************** Handle Stripe Connect Redirect *************/
router.get("/stripe-connect-redirect", Controller.handleStripeConnectRedirect);

/**************** Handle Stripe Connect Refresh *************/
router.get("/stripe-connect-refresh", Controller.handleStripeConnectRefresh);

/**************** All Airport Data *************/
router.get("/all-airport-data", Controller.allAirportData);

/**************** Delete User Account *************/
router.delete("/delete-user-account", authMiddleware, [
    requiredFieldValidator("reason_id"),
    requiredFieldValidator("current_password"),
    requiredFieldValidator("reason"), validate], Controller.deleteUserAccount);

/**************** All Airport Data *************/
router.get("/all-notification", authMiddleware, Controller.allNotification);

/**************** All Airport Data *************/
router.get("/all-delete-reason", authMiddleware, Controller.allDeleteReason);

/**************** All Airport Data *************/
router.post("/help-and-support", authMiddleware, [
    requiredFieldValidator("title"),
    requiredFieldValidator("description"), validate], Controller.helpAndSupport);

const { handleSumSubWebhook } = require('../../controller/user/sumsubWebhookController');

/**************** Test Email *************/
router.post("/test-email", Controller.testEmail);

/**************** SumSub — Generate SDK Access Token *************/
router.get("/sumsub/access-token", authMiddleware, Controller.CreateSumSubAccessToken);

/**************** SumSub — Verify Govt ID (create applicant + upload docs) *************/
router.post(
    "/sumsub/verify-govt-id",
    authMiddleware,
    upload.fields([
        { name: "govt_id_front_image", maxCount: 1 },
        { name: "govt_id_back_image", maxCount: 1 },
    ]),
    Controller.verifyGovtSumSubId
);

/**************** SumSub — Webhook (signature verified inside controller) *************/
router.post("/sumsub/webhook", handleSumSubWebhook);

module.exports = router;
