const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/configuration');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');

// Term And Condition
router.get('/terms_conditions', Controller.getConfigurationByKey);

// Privacy Policies
router.get('/privacy_policies', Controller.getConfigurationByKey);

// Help Support
router.get('/about_us', Controller.getConfigurationByKey);

module.exports = router;
