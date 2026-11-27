require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');
const firebaseService = require('../../config/services/firebaseService');

const { getDistanceAndDurationByCoordsWithRetry, getAirDistanceByCoords } = require("../../config/services/distanceService");
const StripeService = require('../../config/services/stripeServices');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { AdminDeviceToken, DeviceToken, User, CarType, DeliveryAgentByAir, DeliveryAgentMultipleFlights, UnuploadedImage, DeliveryAgentFlightTickets, DeliverySenderByAir, DeliveryPackageBasePrice, CommissionPercentage, DeliveryBidsByAir, DeliverSenderByAirPackageImage } = require('../../models');

// Configure Cloudinary
const cloudinary = require("cloudinary").v2;
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const { Op, where, or } = require('sequelize');
const moment = require('moment-timezone');

function generateOTP() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

/**************** Get All Available Flights  *************/
// async function allAvailableFlights(req, res) {
//   try {
//     const user_id = req.user.id;

//     // Pagination parameters
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const offset = (page - 1) * limit;

//     // Search filters
//     const departureFrom = req.query.departure_from || null;
//     const arrivalAt = req.query.arrival_at || null;
//     const date = req.query.date || null;

//     // Build dynamic where clause
//     const whereClause = {
//       status: 'active',
//       user_id: { [Op.ne]: user_id },
//     };

//     if (departureFrom) whereClause.departure_from = departureFrom;
//     if (arrivalAt) whereClause.arrival_at = arrivalAt;
//     if (date) whereClause.departure_date = date;

//     // Get total count for pagination
//     const totalCount = await DeliveryAgentByAir.count({
//       where: whereClause,
//     });

//     // Get available delivery requests
//     const availableRequests = await DeliveryAgentByAir.findAll({
//       where: whereClause,
//       include: [
//         {
//           model: User,
//           as: 'user',
//           attributes: ['id', 'name', 'profileimage'],
//         },
//       ],
//       order: [['created_at', 'DESC']],
//       limit: limit,
//       offset: offset,
//     });

//     const requests = availableRequests || [];

//     const totalPages = Math.ceil(totalCount / limit);
//     const hasNextPage = page < totalPages;
//     const hasPrevPage = page > 1;

//     return successResponse(res, {
//       message: 'Filtered Available Flight List',
//       availableRequests: requests,
//       pagination: {
//         currentPage: page,
//         totalPages: totalPages,
//         totalItems: totalCount,
//         itemsPerPage: limit,
//         hasNextPage,
//         hasPrevPage,
//         nextPage: hasNextPage ? page + 1 : null,
//         prevPage: hasPrevPage ? page - 1 : null,
//       },
//     }, 200);

//   } catch (error) {
//     console.error(error);
//     return errorResponse(res, 'Internal server error', 500);
//   }
// }

async function allAvailableFlights(req, res) {
  try {
    const user_id = req.user.id;

    // Pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const departureFrom = req.query.departure_from || null;
    const arrivalAt = req.query.arrival_at || null;
    const date = req.query.date || null;

    // Step 1: Build whereClause for DeliveryAgentByAir
    const whereClause = {
      status: 'active',
      user_id: { [Op.ne]: user_id },
    };

    if (departureFrom) whereClause.departure_from = departureFrom;
    if (arrivalAt) whereClause.arrival_at = arrivalAt;
    if (date) whereClause.departure_date = date;

    // Step 2: Get total count for pagination
    const totalCount = await DeliveryAgentByAir.count({
      where: whereClause,
    });

    // Step 3: Get available flights
    const availableFlights = await DeliveryAgentByAir.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'profileimage'],
        },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    // Step 4: Get list of assigned_agent_flight_id + status where user already sent a delivery
    const senderEntries = await DeliverySenderByAir.findAll({
      where: { user_id },
      attributes: ['assigned_agent_flight_id', 'status'],
    });

    // Build a Set of flight ids that are considered "already sent" (status != cancelled)
    // const activeSentFlightIds = new Set(
    //   senderEntries
    //     .filter(entry => entry.assigned_agent_flight_id != null && entry.status !== 'cancelled')
    //     .map(entry => entry.assigned_agent_flight_id)
    // );
    const excludedStatuses = ['cancelled', 'rejected'];

    const activeSentFlightIds = new Set(
      senderEntries
        .filter(entry =>
          entry.assigned_agent_flight_id != null &&
          !excludedStatuses.includes(entry.status)
        )
        .map(entry => entry.assigned_agent_flight_id)
    );
    
    // Step 5: Map flights and add is_already_send flag
    const flightsWithFlag = availableFlights.map(flight => {
      const isAlreadySend = activeSentFlightIds.has(flight.id);
      return {
        ...flight.toJSON(),
        is_already_send: isAlreadySend,
      };
    });

    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return successResponse(res, {
      message: 'Available Flight List with booking status',
      availableRequests: flightsWithFlag,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: totalCount,
        itemsPerPage: limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null,
      },
    }, 200);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

// async function allAvailableFlights(req, res) {
//   try {
//     const user_id = req.user.id;

//     // Pagination parameters
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const offset = (page - 1) * limit;

//     const departureFrom = req.query.departure_from || null;
//     const arrivalAt = req.query.arrival_at || null;
//     const date = req.query.date || null;

//     // Step 1: Find all delivery_sender_by_air_id where DeliverySenderByAir.user_id == user_id
//     const senderEntries = await DeliverySenderByAir.findAll({
//       where: { user_id },
//       attributes: ['assigned_agent_flight_id'],
//     });

//     const assignedAgentFlightIds = senderEntries
//       .map(entry => entry.assigned_agent_flight_id)
//       .filter(id => id !== null); // Remove nulls

//     // Step 2: Build whereClause for DeliveryAgentByAir
//     const whereClause = {
//       status: 'active',
//       user_id: { [Op.ne]: user_id },
//     };

//     if (departureFrom) whereClause.departure_from = departureFrom;
//     if (arrivalAt) whereClause.arrival_at = arrivalAt;
//     if (date) whereClause.departure_date = date;

//     if (assignedAgentFlightIds.length > 0) {
//       // Exclude agent flights already assigned to this user
//       whereClause.id = { [Op.notIn]: assignedAgentFlightIds };
//     }

//     // Step 3: Total count for pagination
//     const totalCount = await DeliveryAgentByAir.count({
//       where: whereClause,
//     });

//     // Step 4: Get available flights
//     const availableRequests = await DeliveryAgentByAir.findAll({
//       where: whereClause,
//       include: [
//         {
//           model: User,
//           as: 'user',
//           attributes: ['id', 'name', 'profileimage'],
//         },
//       ],
//       order: [['created_at', 'DESC']],
//       limit,
//       offset,
//     });

//     const totalPages = Math.ceil(totalCount / limit);
//     const hasNextPage = page < totalPages;
//     const hasPrevPage = page > 1;

//     return successResponse(res, {
//       message: 'Filtered Available Flight List',
//       availableRequests: availableRequests || [],
//       pagination: {
//         currentPage: page,
//         totalPages,
//         totalItems: totalCount,
//         itemsPerPage: limit,
//         hasNextPage,
//         hasPrevPage,
//         nextPage: hasNextPage ? page + 1 : null,
//         prevPage: hasPrevPage ? page - 1 : null,
//       },
//     }, 200);

//   } catch (error) {
//     console.error(error);
//     return errorResponse(res, 'Internal server error', 500);
//   }
// }

/************** Get Available Flight Details ************/
async function getAvailableFlightDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const {
      id,
      pickup_latitude,
      pickup_longitude,
      deliver_latitude,
      deliver_longitude,
      package_weight,
    } = req.query;

    const parsedId = parseInt(id, 10);
    const parsedPackageWeight = parseFloat(package_weight);

    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    if (
      !pickup_latitude ||
      !pickup_longitude ||
      !deliver_latitude ||
      !deliver_longitude ||
      isNaN(parseFloat(pickup_latitude)) ||
      isNaN(parseFloat(pickup_longitude)) ||
      isNaN(parseFloat(deliver_latitude)) ||
      isNaN(parseFloat(deliver_longitude)) ||
      Number.isNaN(parsedPackageWeight)
    ) {
      return errorResponse(res, "All coordinates and package_weight are required and must be valid numbers", 422);
    }

    const deliverySender = await DeliveryAgentByAir.findOne({
      where: { id: parsedId, status: 'active' },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'profileimage'],
        },
        {
          model: DeliveryAgentMultipleFlights,
          as: 'multipleFlights',
        },
      ],
    });

    if (!deliverySender) {
      return errorResponse(res, 'Delivery Sender not found', 404);
    }

    const result = await getAirDistanceByCoords(
      parseFloat(pickup_latitude),
      parseFloat(pickup_longitude),
      parseFloat(deliver_latitude),
      parseFloat(deliver_longitude)
    );

    const deliveryPackageBasePrice = await DeliveryPackageBasePrice.findByPk(1);

    const processingRate = 2.9 / 100;
    const fixedFee = 0.30;
    const taxRate = 5 / 100;

    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig
      ? parseFloat(commissionConfig.package_delivery_by_air)
      : 5.0;

    const basePriceWithoutTax =
      result.distanceMiles * parseFloat(deliveryPackageBasePrice.per_mile_by_air) +
      parsedPackageWeight * parseFloat(deliveryPackageBasePrice.per_pound_by_air);

    const platformTax = taxRate * basePriceWithoutTax;
    const platformBase = processingRate * (basePriceWithoutTax + platformTax) + fixedFee;

    const calculatedBasePrice = parseFloat(
      (basePriceWithoutTax + platformTax + platformBase).toFixed(2)
    );

    const commissionCalculation = StripeService.calculateCommission(
      calculatedBasePrice,
      commissionPercentage
    );

    const calculatedBasePriceWithCommission = parseFloat(
      (commissionCalculation.commissionAmount + calculatedBasePrice).toFixed(2)
    );

    return successResponse(res, {
      message: "Distance and ETA calculated successfully",
      deliverySender,
      calculatedBasePrice: calculatedBasePriceWithCommission,
    }, 200);

  } catch (error) {
    console.error("Error in getAvailableFlightDetails:", error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Create Delivery Sender *****************************/
// async function createDeliverySenderRequest(req, res) {
//   try {
//     const user_id = req.user.id;
//     const {
//       assigned_agent_flight_id,
//       sender_name,
//       sender_phone_no,
//       sender_email_id,
//       receiver_name,
//       receiver_phone_no,
//       receiver_email_id,
//       package_weight,
//       package_instructions,
//       offer_fare_amount,
//       public_ids
//     } = req.body;

//     // Prepare delivery agent data
//     const deliverySenderData = {
//       user_id,
//       assigned_agent_flight_id,
//       sender_name,
//       sender_phone_no,
//       sender_email_id,
//       receiver_name,
//       receiver_phone_no,
//       receiver_email_id,
//       package_weight,
//       package_instructions,
//       offer_fare_amount,
//       status: 'pending'
//     };

//     // Create delivery sender
//     const deliverySender = await DeliverySenderByAir.create(deliverySenderData);

//     // If public_ids are provided, link images
//     if (Array.isArray(public_ids) && public_ids.length > 0) {
//       const unuploadedImages = await UnuploadedImage.findAll({
//         where: {
//           public_id: public_ids,
//           user_id: user_id
//         }
//       });

//       const deliverySenderImageData = unuploadedImages.map(img => ({
//         delivery_sender_by_air_id: deliverySender.id,
//         image: img.image,
//         public_id: img.public_id,
//         status: 'active'
//       }));

//       // Bulk create delivery agent vehicle images
//       await DeliverSenderByAirPackageImage.bulkCreate(deliverySenderImageData);

//       // Cleanup: delete those unuploaded images
//       await UnuploadedImage.destroy({
//         where: {
//           public_id: public_ids,
//           user_id: user_id
//         }
//       });
//     }

//     // Check and update user's wants_to_send_package if it's '0'
//     const user = await User.findByPk(user_id);
//     if (user && user.wants_to_send_package_by_air == '0') {
//       user.wants_to_send_package_by_air = '1';
//       await user.save();
//     }

//     // // Also create a SetupIntent for saving card right away
//     // let setupIntentPayload = null;
//     // try {
//     //   const customerId = await StripeService.ensureCustomer(user);
//     //   const ephemeralKey = await StripeService.createEphemeralKey(customerId);
//     //   const setupIntent = await StripeService.createCustomerSetupIntent(customerId, {
//     //     delivery_sender_by_air_id: deliverySender.id.toString(),
//     //     user_id: user_id.toString()
//     //   });
//     //   setupIntentPayload = { 
//     //     id: setupIntent.id, 
//     //     client_secret: setupIntent.client_secret, 
//     //     status: setupIntent.status,
//     //     customerId: customerId,
//     //     customerEphemeralKeySecret: ephemeralKey.secret
//     //   };

//     //   // Persist flags on the newly created record
//     //   deliverySender.setup_intent_created = true;
//     //   deliverySender.setup_intent_status = setupIntent.status;
//     //   await deliverySender.save();
//     // } catch (siErr) {
//     //   // non-blocking for request creation; frontend can call setup-intent endpoint later
//     //   console.error('SetupIntent creation failed (createDeliverySenderRequest):', siErr);
//     // }

//     const existingBid = await DeliveryBidsByAir.findOne({
//       where: {
//         delivery_sender_by_air_id:user_id,
//         delivery_agent_by_air_id:deliverySender.id,
//       }
//     });

//     if (existingBid) {
//       return errorResponse(res, "Bid already exists between sender and agent", 422);
//     }

//     const deliveryBid = await DeliveryBidsByAir.create({
//       delivery_sender_by_air_id:user_id,
//       delivery_agent_by_air_id:deliverySender.id,
//       bid_amount:offer_fare_amount,
//     });

//     return successResponse(res, { 
//       message: 'Delivery Sender created successfully', 
//       deliverySender:deliverySender,
//       // setup_intent: setupIntentPayload
//     }, 201);
//   } catch (error) {
//     console.error(error);
//     return errorResponse(res, 'Internal server error', 500);
//   }
// }

async function createDeliverySenderRequest(req, res) {
  try {
    const user_id = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const {
      assigned_agent_flight_id,
      sender_name,
      sender_phone_no,
      sender_email_id,
      receiver_name,
      receiver_phone_no,
      receiver_email_id,
      package_weight,
      package_instructions,
      offer_fare_amount,
      public_ids
    } = req.body;

    // Prepare delivery sender data
    const deliverySenderData = {
      user_id,
      assigned_agent_flight_id,
      sender_name,
      sender_phone_no,
      sender_email_id,
      receiver_name,
      receiver_phone_no,
      receiver_email_id,
      package_weight,
      package_instructions,
      offer_fare_amount,
      status: 'pending'
    };

    // Prevent duplicate delivery sender creation
    const existingDeliverySender = await DeliverySenderByAir.findOne({
      where: {
        user_id,
        assigned_agent_flight_id,
        status: 'pending'
      }
    });

    if (existingDeliverySender) {
      return errorResponse(res, 'Duplicate delivery request already exists.', 422); // HTTP 409 Conflict
    }
    // Create delivery sender entry
    const deliverySender = await DeliverySenderByAir.create(deliverySenderData);

    // Link uploaded images, if any
    if (Array.isArray(public_ids) && public_ids.length > 0) {
      const unuploadedImages = await UnuploadedImage.findAll({
        where: {
          public_id: public_ids,
          user_id
        }
      });

      const deliverySenderImageData = unuploadedImages.map(img => ({
        delivery_sender_by_air_id: deliverySender.id,
        image: img.image,
        public_id: img.public_id,
        status: 'active'
      }));

      // Bulk create associated images
      await DeliverSenderByAirPackageImage.bulkCreate(deliverySenderImageData);

      // Remove unuploaded images after linking
      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id
        }
      });
    }

    // Update user's package-sending intent if not already set
    const user = await User.findByPk(user_id);
    if (user && user.wants_to_send_package_by_air === '0') {
      user.wants_to_send_package_by_air = '1';
      await user.save();
    }

    // Prevent duplicate bid creation
    const existingBid = await DeliveryBidsByAir.findOne({
      where: {
        delivery_sender_by_air_id: deliverySender.id,
        delivery_agent_by_air_id: assigned_agent_flight_id
      }
    });

    if (!existingBid) {
      await DeliveryBidsByAir.create({
        delivery_sender_by_air_id: deliverySender.id,
        delivery_agent_by_air_id: assigned_agent_flight_id,
        bid_amount: offer_fare_amount
      });
    }

    const assignedAgentFlight = await DeliveryAgentByAir.findOne({
      where: { id: assigned_agent_flight_id },
    });

    const title = 'New Delivery Request Assigned';
    const body = `Your delivery service from ${assignedAgentFlight.departure_from} to ${assignedAgentFlight.arrival_at} has been requested by ${user_name}. Please review and respond.`;
    const action = 'new_delivery_request';

    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: assignedAgentFlight.user_id },
      attributes: ['device_token'] // Select only the device_token column
    });

    // Extract the device_token values into an array
    const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
    // Sample notification data
    const notification = {
      title: title,
      body: body,
    };

    const notificationData = {
      delivery_sender_id: deliverySender.id,
      assigned_agent_flight_id: assigned_agent_flight_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, assignedAgentFlight.user_id);

    // Create a new delivery bid
    return successResponse(res, {
      message: 'Delivery Sender created successfully',
      deliverySender
    }, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/*********** Get Setup Intent *****************/
async function getSetupIntent(req, res) {
  try {
    const user_id = req.user.id;

    let setupIntentPayload = null;

    const user = await User.findByPk(user_id);

    try {
      const customerId = await StripeService.ensureCustomer(user);
      const ephemeralKey = await StripeService.createEphemeralKey(customerId);
      const setupIntent = await StripeService.createCustomerSetupIntent(customerId, {
        user_id: user_id.toString(),
      });

      setupIntentPayload = {
        id: setupIntent.id,
        client_secret: setupIntent.client_secret,
        status: setupIntent.status,
        customerId,
        customerEphemeralKeySecret: ephemeralKey.secret,
      };

    } catch (siErr) {
      setupIntentPayload = {
        id: "",
        client_secret: "",
        status: "",
        customerId: "",
        customerEphemeralKeySecret: "",
      };
      console.error('Stripe SetupIntent creation failed:', siErr);
    }

    return successResponse(res, {
      message: 'Delivery Sender By Air updated successfully',
      setup_intent: setupIntentPayload,
    }, 200);

  } catch (error) {
    console.error('Internal error:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/*********** Update Payment Bid Amount Delivery Sender *****************/
async function paymentBidAmountForDelivery(req, res) {
  try {
    const user_id = req.user.id;
    const { delivery_sender_by_air_id, bid_amount } = req.body;

    // Fetch the deliverySenderByAir record
    const deliverySenderByAir = await DeliverySenderByAir.findOne({
      where: { id: delivery_sender_by_air_id, user_id },
    });

    if (!deliverySenderByAir) {
      return errorResponse(res, 'Delivery sender record not found or unauthorized', 422);
    }

    // Update the bid amount
    deliverySenderByAir.offer_fare_amount = bid_amount;
    await deliverySenderByAir.save();

    let setupIntentPayload = null;

    if (!deliverySenderByAir.setup_intent_created) {
      const user = await User.findByPk(user_id);

      try {
        const customerId = await StripeService.ensureCustomer(user);
        const ephemeralKey = await StripeService.createEphemeralKey(customerId);
        const setupIntent = await StripeService.createCustomerSetupIntent(customerId, {
          delivery_sender_by_air_id: delivery_sender_by_air_id.toString(),
          user_id: user_id.toString(),
        });

        setupIntentPayload = {
          id: setupIntent.id,
          client_secret: setupIntent.client_secret,
          status: setupIntent.status,
          customerId,
          customerEphemeralKeySecret: ephemeralKey.secret,
        };

        deliverySenderByAir.setup_intent_created = true;
        deliverySenderByAir.setup_intent_status = setupIntent.status;
        await deliverySenderByAir.save();
      } catch (siErr) {
        console.error('Stripe SetupIntent creation failed:', siErr);
      }
    }

    return successResponse(res, {
      message: 'Delivery Sender By Air updated successfully',
      deliverySenderByAir,
      setup_intent: setupIntentPayload,
    }, 200);

  } catch (error) {
    console.error('Internal error:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/**
 * Attach a payment method to the sender's Stripe customer
 */
async function attachPaymentMethodForDelivery(req, res) {
  try {
    const userId = req.user.id;
    const { payment_method_id, set_default } = req.body;
    if (!payment_method_id) return errorResponse(res, 'payment_method_id is required', 422);

    const user = await User.findByPk(userId);
    if (!user) return errorResponse(res, 'User not found', 404);

    const customerId = await StripeService.ensureCustomer(user);
    await StripeService.attachPaymentMethodToCustomer(customerId, payment_method_id, set_default !== '0');

    // Return the newly set default for client awareness
    const defaultPm = await StripeService.getCustomerDefaultPaymentMethod(customerId);

    return successResponse(res, {
      message: 'Payment method attached successfully',
      default_payment_method_id: defaultPm
    }, 200);
  } catch (error) {
    console.error('attachPaymentMethodForDelivery error:', error);
    return errorResponse(res, 'Failed to attach payment method', 500);
  }
}

/************** Upload Images According to Type *********************/
async function uploadPackageImage(req, res) {
  try {
    const user_id = req.user.id;

    if (!req.file) {
      return errorResponse(res, 'Image file is required', 422);
    }

    // Determine the folder based on type
    const folder = 'delivery_sender_by_air/package/images';;

    // Upload to Cloudinary using memory buffer
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      // Convert buffer to stream and upload
      streamifier.createReadStream(req.file.buffer).pipe(stream);
    });

    // Save to DB
    const unuploadedImage = await UnuploadedImage.create({
      user_id,
      image: result.secure_url,
      public_id: result.public_id,
    });

    const data = {
      message: 'Delivery Sender Package image uploaded successfully',
      image: unuploadedImage,
    };

    return successResponse(res, data, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/************** Upload Images According to Type *********************/
async function deleteUploadedDeliveryImage(req, res) {
  try {
    const user_id = req.user.id;
    const { public_id } = req.body;

    if (!public_id) {
      return errorResponse(res, 'Public Id is required', 422);
    }

    // Find image in DB
    const imageRecord = await UnuploadedImage.findOne({
      where: { user_id, public_id },
    });

    if (!imageRecord) {
      return errorResponse(res, 'Image not found or not owned by user', 404);
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(public_id);

    // Delete from DB
    await imageRecord.destroy();

    const data = {
      message: 'Delivery Sender image deleted successfully',
      public_id,
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**
 * Get Delivery Sender full details for the requesting user
 */
async function getDeliverySenderByAirDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    const deliverySender = await DeliverySenderByAir.findOne({
      where: { id: parsedId, user_id: requesterUserId },
      include: [
        {
          model: User,
          as: 'user', // Changed from 'sender' to 'user' to match model definition
          attributes: ['id', 'name', 'profileimage', 'address']
        },
        {
          model: DeliveryAgentByAir,
          as: 'assignedAgentFlight', // Correct association from the model
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
            },
            {
              model: DeliveryAgentMultipleFlights,
              as: 'multipleFlights',
              required: false
            },
            {
              model: DeliveryAgentFlightTickets,
              as: 'flightTickets',
              required: false
            }
          ]
        }
      ]
    });

    if (!deliverySender) {
      return errorResponse(res, 'Delivery Sender not found', 404);
    }

    return successResponse(res, deliverySender, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Calculate Delivery Distance and ETA *************/
async function calculateAirDistance(req, res) {
  try {
    const { pickup_latitude, pickup_longitude, deliver_latitude, deliver_longitude } = req.body;

    if (
      pickup_latitude == null ||
      pickup_longitude == null ||
      deliver_latitude == null ||
      deliver_longitude == null
    ) {
      return res.status(422).json({ error: "All coordinates must be provided." });
    }

    const result = getAirDistanceByCoords(
      pickup_latitude,
      pickup_longitude,
      deliver_latitude,
      deliver_longitude
    );

    return successResponse(res, {
      message: "Air distance calculated successfully",
      ...result,
    }, 200);

  } catch (error) {
    console.error("Error in calculateAirDistance:", error);
    return errorResponse(res, "Failed to calculate air distance", 500);
  }
}

/**************** Get Delivery Package Base Price *************/
async function getPackageBasePrice(req, res) {
  try {
    const { pickup_latitude, pickup_longitude, deliver_latitude, deliver_longitude, package_weight } = req.body;

    // Validate coordinates
    if (!pickup_latitude || !pickup_longitude || !deliver_latitude || !deliver_longitude) {
      return errorResponse(res, "All coordinates are required", 422);
    }

    // Try to get distance with retry mechanism
    const result = getAirDistanceByCoords(
      pickup_latitude,
      pickup_longitude,
      deliver_latitude,
      deliver_longitude
    );

    const deliveryPackageBasePrice = await DeliveryPackageBasePrice.findByPk(1);

    const processingRate = 2.9 / 100;
    const fixedFee = 0.30;
    const taxRate = 5 / 100;

    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.package_delivery_by_air) : 5.0; // Default 5%


    const basePriceWithoutTax = (result.distanceMiles * parseFloat(deliveryPackageBasePrice.per_mile_by_air)) + (package_weight * parseFloat(deliveryPackageBasePrice.per_pound_by_air));
    const platformTax = taxRate * basePriceWithoutTax;
    const platformBase = (processingRate * (basePriceWithoutTax + platformTax)) + fixedFee;
    const calculatedBasePrice = parseFloat((basePriceWithoutTax + platformTax + platformBase).toFixed(2));

    // Calculate commission from rental charges total price
    const commissionCalculation = StripeService.calculateCommission(calculatedBasePrice, commissionPercentage);
    const calculatedBasePriceWithCommission = parseFloat((commissionCalculation.commissionAmount + calculatedBasePrice).toFixed(2));
    return successResponse(res, {
      message: "Distance and ETA calculated successfully",
      calculatedBasePrice: calculatedBasePriceWithCommission,
      // ...result,.
    }, 200);

  } catch (error) {
    console.error("Error in getPackageBasePrice:", error);
    return errorResponse(res, "Failed to calculate distance and ETA", 500);
  }
}

/**************** Get Delivery Package Base Price *************/
async function sendRequestToAgent(req, res) {
  try {
    const { delivery_sender_by_air_id, delivery_agent_by_air_id, bid_amount } = req.body;

    const existingBid = await DeliveryBidsByAir.findOne({
      where: {
        delivery_sender_by_air_id,
        delivery_agent_by_air_id,
      }
    });

    if (existingBid) {
      return errorResponse(res, "Bid already exists between sender and agent", 422);
    }

    const deliveryBid = await DeliveryBidsByAir.create({
      delivery_sender_by_air_id,
      delivery_agent_by_air_id,
      bid_amount,
    });

    return successResponse(res, {
      message: "Bid created successfully",
      deliveryBid,
    }, 201);

  } catch (error) {
    console.error("Error in sendRequestToAgent:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Get Flight Bids Details *************/
async function getFlightBidsDetails(req, res) {
  try {
    const { id } = req.params;

    const deliveryBids = await DeliveryBidsByAir.findOne({
      where: { id },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          attributes: ['id', 'user_id', 'sender_name', 'receiver_name', 'offer_fare_amount', 'package_instructions', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
            },
            {
              model: DeliverSenderByAirPackageImage,
              as: 'packageImages',
              attributes: ['id', 'image', 'public_id', 'status'],
            },
          ],
        },
        {
          model: DeliveryAgentByAir,
          as: 'deliveryAgent',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
          include: [
            {
              model: DeliveryAgentMultipleFlights,
              as: 'multipleFlights',
              attributes: [
                'id', 'departure_from', 'departure_date', 'departure_time',
                'arrival_at', 'arrival_date', 'arrival_time',
                'airline_name', 'flight_number', 'booking_reference', 'status'
              ],
            },
            // {
            //   model: DeliveryAgentFlightTickets,
            //   as: 'flightTickets',
            //   attributes: ['id', 'image', 'public_id', 'status'],
            // },
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
            },
          ],
        },
      ],
    });

    if (!deliveryBids) {
      return successResponse(res, [], 200);
      // return errorResponse(res, '', 404);
    }

    return successResponse(res, deliveryBids, 200);
  } catch (error) {
    console.error('Error fetching Delivery Bids By Air:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Available Delivery Requests for Bidding *************/
async function getBiddingRequestList(req, res) {
  try {
    const user_id = req.user.id;
    const { status } = req.query;

    // Pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Get total count for pagination
    const totalCount = await DeliveryBidsByAir.count({
      where: {
        status: status, // in_progress , pending ,rejected
      },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          where: { user_id }, // Filter senders by current user
          required: true,    // Ensures the WHERE filter is enforced in the join
          attributes: ['id', 'user_id', 'offer_fare_amount', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address']
            }
          ],
        }
      ],
    });


    // Get available delivery requests for bidding
    const availableRequests = await DeliveryBidsByAir.findAll({
      where: {
        status: status,
      },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          where: { user_id }, // Filter senders by current user
          required: true,    // Ensures the WHERE filter is enforced in the join
          attributes: ['id', 'user_id', 'offer_fare_amount', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address']
            }
          ],
        },
        {
          model: DeliveryAgentByAir,
          as: 'deliveryAgent',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ]
        },
      ],
      order: [['created_at', 'DESC']],
      limit: limit,
      offset: offset
    });

    // Ensure availableRequests is always an array
    const requests = availableRequests || [];
    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return successResponse(res, {
      message: 'Bidding Request List From Agent After Accepted',
      availableRequests: requests,
      pagination: {
        currentPage: page,
        totalPages: totalPages,
        totalItems: totalCount,
        itemsPerPage: limit,
        hasNextPage: hasNextPage,
        hasPrevPage: hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null
      }
    }, 200);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Accept or Reject Bid By Delivery Agent **************************/
async function respondToBidBySender(req, res) {
  try {
    const userId = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const { bid_id, status } = req.body; // Expect status: 'accepted' or 'rejected'

    if (!['accepted', 'rejected'].includes(status)) {
      return errorResponse(res, 'Invalid status provided. Must be "accepted" or "rejected".', 422);
    }

    // Find the DeliveryBidByAir record first
    const bidRecord = await DeliveryBidsByAir.findOne({
      where: { id: bid_id },
      include: [
        {
          model: DeliveryAgentByAir,
          as: 'deliveryAgent',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
        },
      ],
    });

    if (!bidRecord) {
      return errorResponse(res, 'Delivery bid not found', 422);
    }

    let title = "Test Notification";
    let body = "This is a test push notification from RentNDeliver API";
    let action = "test_notification";

    // Update the DeliveryBidsByAir record
    await DeliveryBidsByAir.update(
      {
        status: status,
      },
      {
        where: { id: bid_id },
      }
    );

    if (status == 'accepted') {
      title = 'Delivery Request Accepted';
      body = `Your delivery service from ${bidRecord.deliveryAgent.departure_from} to ${bidRecord.deliveryAgent.arrival_at} has been accepted by ${user_name}. Please prepare for the delivery.`;
      action = 'delivery_request_accepted';

      const otp = generateOTP();
      // Update the related DeliverySenderByAir record
      await DeliverySenderByAir.update(
        {
          offer_fare_amount: bidRecord.bid_amount,
          status: status,
          otp
        },
        {
          where: { id: bidRecord.delivery_sender_by_air_id },
        }
      );
    } else {
      title = 'Delivery Request Rejected';
      body = `Your delivery service from ${bidRecord.deliveryAgent.departure_from} to ${bidRecord.deliveryAgent.arrival_at} has been rejected by ${user_name}.`;
      action = 'delivery_request_rejected';
    }

    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: bidRecord.deliveryAgent.user_id },
      attributes: ['device_token']
    });

    // Extract the device_token values into an array
    const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
    // Sample notification data
    const notification = {
      title: title,
      body: body,
    };

    const notificationData = {
      delivery_sender_id: bidRecord.delivery_sender_by_air_id,
      assigned_agent_flight_id: bidRecord.delivery_agent_by_air_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, bidRecord.deliveryAgent.user_id);

    const data = {
      message: `Bid has been ${status} successfully.`,
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error('Error in respondToBidBySender:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/**************** Get My Booking List *************/
async function getMyBookingList(req, res) {
  try {
    const user_id = req.user.id;
    const { booking_status, page = 1, limit = 10 } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const deliveryBids = await DeliverySenderByAir.findAndCountAll({
      where: {
        booking_status,
        user_id,
        status: { [Op.in]: ['accepted', 'in_progress'] },
      },
      attributes: [
        'id', 'user_id', 'assigned_agent_flight_id', 'package_weight', 'offer_fare_amount',
        'package_instructions', 'status', 'booking_status'
      ],
      include: [
        {
          model: DeliveryAgentByAir,
          as: 'assignedAgentFlight',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
            },
          ],
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'profileimage', 'address'],
        },
      ],
      limit: parseInt(limit),
      offset,
      order: [['id', 'DESC']],
    });

    if (deliveryBids.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        meta: {
          total: 0,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: 0,
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: deliveryBids.rows,
      meta: {
        total: deliveryBids.count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(deliveryBids.count / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Error fetching delivery bids history:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Cancel Flight Booking Parcel **************************/
async function cancelFlightBookingParcel(req, res) {
  try {
    const userId = req.user.id;
    const user_timezone = req.user?.timezone || 'UTC';
    const { delivery_sender_by_air_id } = req.body;

    // Find the DeliverySenderByAir record
    const deliverySenderByAir = await DeliverySenderByAir.findOne({
      where: { id: delivery_sender_by_air_id },
    });

    if (!deliverySenderByAir) {
      return errorResponse(res, 'Delivery bid not found', 422);
    }

    // Update the DeliverySenderByAir record
    deliverySenderByAir.status = 'cancelled';
    deliverySenderByAir.booking_status = 'cancelled';
    await deliverySenderByAir.save();

    // Cancel associated DeliveryBidsByAir records
    await DeliveryBidsByAir.update(
      { status: 'cancelled' },
      {
        where: {
          delivery_sender_by_air_id: delivery_sender_by_air_id,
          delivery_agent_by_air_id: deliverySenderByAir.assigned_agent_flight_id,
        },
      }
    );

    const assignedAgentFlight = await DeliveryAgentByAir.findOne({
      where: { id: deliverySenderByAir.assigned_agent_flight_id },
    });

    let title = 'Booking Cancelled';
    let body = `Your booking request has been cancelled from ${assignedAgentFlight.departure_from} to (${assignedAgentFlight.arrival_at}) `;
    let action = "air_booking_cancelled_by_user";

    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: assignedAgentFlight.user_id },
      attributes: ['device_token'] // Select only the device_token column
    });

    // Extract the device_token values into an array
    const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
    // Sample notification data
    const notification = {
      title: title,
      body: body,
    };

    const notificationData = {
      delivery_sender_id: deliverySenderByAir.id,
      assigned_agent_flight_id: deliverySenderByAir.assigned_agent_flight_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, assignedAgentFlight.user_id);

    const data = {
      message: 'Delivery sender by air has been successfully cancelled.',
    };

    return successResponse(res, data, 200);

  } catch (error) {
    console.error('Error in cancelFlightBookingParcel:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get History List *************/
async function getMyHistoryList(req, res) {
  try {
    const user_id = req.user.id;
    const { page = 1, limit = 10 } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const deliveryBids = await DeliverySenderByAir.findAndCountAll({
      where: {
        user_id,
        status: 'completed',
        booking_status: 'completed',
      },
      attributes: [
        'id', 'user_id', 'assigned_agent_flight_id', 'package_weight', 'offer_fare_amount',
        'package_instructions', 'status', 'booking_status'
      ],
      include: [
        {
          model: DeliveryAgentByAir,
          as: 'assignedAgentFlight',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
            },
          ],
        },
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'profileimage', 'address'],
        },
      ],
      limit: parseInt(limit),
      offset,
      order: [['id', 'DESC']],
    });

    if (deliveryBids.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        meta: {
          total: 0,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: 0,
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: deliveryBids.rows,
      meta: {
        total: deliveryBids.count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(deliveryBids.count / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Error fetching delivery bids history:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


module.exports = {
  allAvailableFlights,
  getAvailableFlightDetails,
  createDeliverySenderRequest,
  paymentBidAmountForDelivery,
  getSetupIntent,
  uploadPackageImage,
  deleteUploadedDeliveryImage,
  getBiddingRequestList,
  getDeliverySenderByAirDetails,
  calculateAirDistance,
  getPackageBasePrice,
  attachPaymentMethodForDelivery,
  sendRequestToAgent,
  getFlightBidsDetails,
  respondToBidBySender,
  getMyBookingList,
  cancelFlightBookingParcel,
  getMyHistoryList,
};
