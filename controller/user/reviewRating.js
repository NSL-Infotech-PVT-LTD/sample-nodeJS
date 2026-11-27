require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');

const { getDistanceAndDurationByCoordsWithRetry } = require("../../config/services/distanceService");
const { getIo, getOnlineAgents } = require('../../config/services/socket');
const StripeService = require('../../config/services/stripeServices');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { User,CarOwnerRatingReview, DeliveryAgentRatingReview,DeliveryByAirRatingReview, } = require('../../models');

const { Op, where, or } = require('sequelize');
const moment = require('moment-timezone');

/********************* Create Delivery Sender *****************************/
async function createRatingDeliveryByAir(req, res) {
  try {
    const user_id = req.user?.id;
    const { user_to_id, agent_flight_id,rating, review } = req.body;

    if (user_id == user_to_id) {
      return errorResponse(res, 'You cannot rate yourself', 422);
    }

    // Create rating and review
    const ratingData = await DeliveryByAirRatingReview.create({
      user_from_id: user_id,
      user_to_id,
      agent_flight_id,
      rating,
      review,
    });

    return successResponse(res,
      { message: 'Rating and review created successfully', ratingData },
      201
    );
  } catch (error) {
    console.error('Error creating delivery rating:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

async function createRatingDeliveryByRoad(req, res) {
  try {
    const user_id = req.user?.id;
    const { user_to_id, delivery_agent_id,rating, review } = req.body;

    if (user_id == user_to_id) {
      return errorResponse(res, 'You cannot rate yourself', 422);
    }

    // Create rating and review
    const ratingData = await DeliveryAgentRatingReview.create({
      user_from_id: user_id,
      user_to_id,
      delivery_agent_id,
      rating,
      review,
    });

    return successResponse(res,
      { message: 'Rating and review created successfully', ratingData },
      201
    );
  } catch (error) {
    console.error('Error creating delivery rating:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

async function createRatingCarOwner(req, res) {
  try {
    const user_id = req.user?.id;
    const { user_to_id, car_id,rating, review } = req.body;

    if (user_id == user_to_id) {
      return errorResponse(res, 'You cannot rate yourself', 422);
    }

    // Create rating and review
    const ratingData = await DeliveryAgentRatingReview.create({
      user_from_id: user_id,
      user_to_id,
      car_id,
      rating,
      review,
    });

    return successResponse(res,
      { message: 'Rating and review created successfully', ratingData },
      201
    );
  } catch (error) {
    console.error('Error creating delivery rating:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


module.exports = {
  createRatingDeliveryByAir,
  createRatingDeliveryByRoad,
  createRatingCarOwner,
};
