const express = require('express');
const router = express.Router();
const Controller = require('../../controller/user/reviewRating');
const authMiddleware = require("../../middleware/authMiddleware");

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({ storage });

const { requiredFieldValidator, validate } = require('../../config/services/validations');


/****************************** Save Rating Delivery By Air *****************************/
router.post("/delivery-by-air", authMiddleware,[
  requiredFieldValidator("user_to_id"),
  requiredFieldValidator("agent_flight_id"),
  requiredFieldValidator("rating"),
  requiredFieldValidator("review"), validate],Controller.createRatingDeliveryByAir);
  
/****************************** Save Rating Delivery By Road *****************************/
router.post("/delivery-by-road", authMiddleware,[
  requiredFieldValidator("user_to_id"),
  requiredFieldValidator("delivery_agent_id"),
  requiredFieldValidator("rating"),
  requiredFieldValidator("review"), validate],Controller.createRatingDeliveryByRoad);
  
/****************************** Save Rating Rental Car Owner  *****************************/
router.post("/car-owner", authMiddleware,[
  requiredFieldValidator("user_to_id"),
  requiredFieldValidator("car_id"),
  requiredFieldValidator("rating"),
  requiredFieldValidator("review"), validate],Controller.createRatingCarOwner);

module.exports = router;
