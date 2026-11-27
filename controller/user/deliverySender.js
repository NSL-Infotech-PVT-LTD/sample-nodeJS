require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');

const { getDistanceAndDurationByCoordsWithRetry } = require("../../config/services/distanceService");
const { getIo, getOnlineAgents } = require('../../config/services/socket');
const StripeService = require('../../config/services/stripeServices');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { User, CarType, DeliverySender, DeliverySenderPackageImage,UnuploadedImage, DeliveryAgent,DeliveryBids, DeliveryAgentVehicleImage, DeliveryPackageBasePrice,CommissionPercentage } = require('../../models');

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

/********************* Create Delivery Sender *****************************/
async function createDeliverySenderRequest(req, res) {
  try {
    const user_id = req.user.id;
    const {
      assigned_agent_id,
      pickup_from_address,
      pickup_from_latitude,
      pickup_from_longitude,
      pickup_phone_no,
      // pickup_email_id,
      pickup_enter_name,
      deliver_to_address,
      deliver_to_latitude,
      deliver_to_longitude,
      deliver_phone_no,
      deliver_email_id,
      deliver_enter_name,
      package_weight,
      package_instructions,
      offer_fare_amount,
      public_ids
    } = req.body;

    // Normalize and validate assigned agent id (optional)
    let normalizedAssignedAgentId = null;
    if (assigned_agent_id !== undefined && assigned_agent_id !== null && assigned_agent_id !== '') {
      const parsedId = parseInt(assigned_agent_id, 10);
      if (Number.isNaN(parsedId)) {
        return errorResponse(res, 'assigned_agent_id must be a valid integer', 422);
      }
      const existingAgent = await DeliveryAgent.findByPk(parsedId);
      if (!existingAgent) {
        return errorResponse(res, 'Assigned delivery agent not found', 422);
      }
      normalizedAssignedAgentId = parsedId;
    }

    // First check if there is an existing pending request for this user
    const existingPending = await DeliverySender.findOne({
      where: { user_id, status: 'pending' },
      order: [['created_at', 'DESC']]
    });

    // If an existing pending request exists, do NOT create a new one
    if (existingPending) {


      // Update only fields provided
      const updatableFields = {
        pickup_from_address,
        pickup_from_latitude,
        pickup_from_longitude,
        pickup_phone_no,
        pickup_enter_name,
        deliver_to_address,
        deliver_to_latitude,
        deliver_to_longitude,
        deliver_phone_no,
        deliver_email_id,
        deliver_enter_name,
        package_weight,
        package_instructions,
        offer_fare_amount,
        assigned_agent_id: normalizedAssignedAgentId
      };

      Object.keys(updatableFields).forEach(key => {
        if (updatableFields[key] !== undefined && updatableFields[key] !== null && updatableFields[key] !== '') {
          existingPending[key] = updatableFields[key];
        }
      });

      await existingPending.save();

      // 🔹 Handle images replacement
      if (Array.isArray(public_ids) && public_ids.length > 0) {
        // Find existing images
        const existingImages = await DeliverySenderPackageImage.findAll({
          where: { delivery_sender_id: existingPending.id }
        });

        // Delete from Cloudinary
        for (const img of existingImages) {
          try {
            await cloudinary.uploader.destroy(img.public_id);
          } catch (cldErr) {
            console.error(`Failed to delete Cloudinary image ${img.public_id}`, cldErr);
          }
        }


        // Fetch uploaded images
        const unuploadedImages = await UnuploadedImage.findAll({
          where: { public_id: public_ids, user_id }
        });

        const deliverySenderImageData = unuploadedImages.map(img => ({
          delivery_sender_id: existingPending.id,
          image: img.image,
          public_id: img.public_id,
          status: 'active'
        }));

        await DeliverySenderPackageImage.bulkCreate(deliverySenderImageData);

        await UnuploadedImage.destroy({
          where: { public_id: public_ids, user_id }
        });

        // Delete from DB
        if(existingPending.public_id){
          await DeliverySenderPackageImage.destroy({
            where: { delivery_sender_id: existingPending.id,public_id:existingPending.public_id }
          });
        }
      }
      
      let setupIntentPayload = null;
      // setupIntentPayload = { 
      //   id: '', 
      //   client_secret: '', 
      //   status: '',
      //   customerId: '',
      //   customerEphemeralKeySecret: ''
      // };

      try {
        const user = await User.findByPk(user_id);
        const customerId = await StripeService.ensureCustomer(user);
        const ephemeralKey = await StripeService.createEphemeralKey(customerId);
        const setupIntent = await StripeService.createCustomerSetupIntent(customerId, {
          delivery_sender_id: existingPending.id.toString(),
          user_id: user_id.toString()
        });
        setupIntentPayload = { 
          id: setupIntent.id, 
          client_secret: setupIntent.client_secret, 
          status: setupIntent.status,
          customerId: customerId,
          customerEphemeralKeySecret: ephemeralKey.secret
        };

        // Persist flags on existing record
        existingPending.setup_intent_created = true;
        existingPending.setup_intent_status = setupIntent.status;
        await existingPending.save();
      } catch (siErr) {
        console.error('SetupIntent creation failed (existing createDeliverySenderRequest):', siErr);
      }

      // ✅ Coerce offer_fare_amount to string in response
      const responseData = {
        ...existingPending.toJSON(),
        offer_fare_amount: existingPending.offer_fare_amount?.toString() || null,
        pickup_from_latitude: existingPending.pickup_from_latitude?.toString() || null,
        pickup_from_longitude: existingPending.pickup_from_longitude?.toString() || null,
        deliver_to_latitude: existingPending.deliver_to_latitude?.toString() || null,
        deliver_to_longitude: existingPending.deliver_to_longitude?.toString() || null,
      };
      return successResponse(res, {
        message: 'Existing delivery request found',
        deliverySender: responseData,
        setup_intent: setupIntentPayload
      }, 200);
    }

    // Prepare delivery agent data
    const deliverySenderData = {
      user_id,
      assigned_agent_id: normalizedAssignedAgentId,
      pickup_from_address,
      pickup_from_latitude,
      pickup_from_longitude,
      pickup_phone_no,
      // pickup_email_id,
      pickup_enter_name,
      deliver_to_address,
      deliver_to_latitude,
      deliver_to_longitude,
      deliver_phone_no,
      deliver_email_id,
      deliver_enter_name,
      package_weight,
      package_instructions,
      offer_fare_amount,
      status: 'pending'
    };

    // Create delivery sender
    const deliverySender = await DeliverySender.create(deliverySenderData);

    // If public_ids are provided, link images
    if (Array.isArray(public_ids) && public_ids.length > 0) {
      const unuploadedImages = await UnuploadedImage.findAll({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });

      const deliverySenderImageData = unuploadedImages.map(img => ({
        delivery_sender_id: deliverySender.id,
        image: img.image,
        public_id: img.public_id,
        status: 'active'
      }));

      // Bulk create delivery agent vehicle images
      await DeliverySenderPackageImage.bulkCreate(deliverySenderImageData);

      // Cleanup: delete those unuploaded images
      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });
    }

    // Check and update user's wants_to_send_package if it's '0'
    const user = await User.findByPk(user_id);
    if (user && user.wants_to_send_package == '0') {
      user.wants_to_send_package = '1';
      await user.save();
    }

    // Also create a SetupIntent for saving card right away
    let setupIntentPayload = null;
    try {
      const customerId = await StripeService.ensureCustomer(user);
      const ephemeralKey = await StripeService.createEphemeralKey(customerId);
      const setupIntent = await StripeService.createCustomerSetupIntent(customerId, {
        delivery_sender_id: deliverySender.id.toString(),
        user_id: user_id.toString()
      });
      setupIntentPayload = { 
        id: setupIntent.id, 
        client_secret: setupIntent.client_secret, 
        status: setupIntent.status,
        customerId: customerId,
        customerEphemeralKeySecret: ephemeralKey.secret
      };

      // Persist flags on the newly created record
      deliverySender.setup_intent_created = true;
      deliverySender.setup_intent_status = setupIntent.status;
      await deliverySender.save();
    } catch (siErr) {
      // non-blocking for request creation; frontend can call setup-intent endpoint later
      console.error('SetupIntent creation failed (createDeliverySenderRequest):', siErr);
    }

    // ✅ Coerce offer_fare_amount to string in response
    const responseData = {
      ...deliverySender.toJSON(),
      offer_fare_amount: deliverySender.offer_fare_amount?.toString() || null,
      pickup_from_latitude: deliverySender.pickup_from_latitude?.toString() || null,
      pickup_from_longitude: deliverySender.pickup_from_longitude?.toString() || null,
      deliver_to_latitude: deliverySender.deliver_to_latitude?.toString() || null,
      deliver_to_longitude: deliverySender.deliver_to_longitude?.toString() || null,
    };

    return successResponse(res, { 
      message: 'Delivery Sender created successfully', 
      deliverySender:responseData,
      setup_intent: setupIntentPayload
    }, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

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

    const deliverySender = await DeliverySender.findOne({
      where: { 
        user_id: userId,
        status: { [Op.in]: ["pending", "in_progress", "accepted"] }
      }, order: [['created_at', 'DESC']] 
    });

    return successResponse(res, {
      message: 'Payment method attached successfully',
      default_payment_method_id: defaultPm,
      deliverySenderId: deliverySender ? deliverySender.id : null,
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
    const folder = 'delivery_sender/package/images';;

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
async function getDeliverySenderDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    const deliverySender = await DeliverySender.findOne({
      where: { id: parsedId, user_id: requesterUserId },
      // attributes: ['id','user_id','assigned_agent_id','offer_fare_amount','otp','status'],
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address','phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id'],
          where: { status: 'active' },
          required: false
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id','user_id','car_type','vehicle_name','vehicle_number','model_year','package_weight','status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address','phone_no']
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

/**************** Get Available Delivery Requests for Bidding *************/
async function getBiddingRequestList(req, res) {
  try {
    const user_id = req.user.id;
    
    // Pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Get total count for pagination
    const totalCount = await DeliveryBids.count({
      where: {
        status: 'in_progress',
        sender_id: user_id
      }
    });

    // Get available delivery requests for bidding
    const availableRequests = await DeliveryBids.findAll({
      where: {
        status: 'in_progress',
        sender_id: user_id
      },
      include: [
        {
          model: User,
          as: 'deliveryAgent',
          attributes: ['id', 'name', 'profileimage','phone_no']
        },
        {
          model: DeliverySender,
          as: 'deliveryRequest',
          include: [
            {
              model: DeliverySenderPackageImage,
              as: 'packageImages',
              attributes: ['id', 'image', 'public_id'],
              where: { status: 'active' },
              required: false
            }
          ]
        }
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

/**************** Calculate Delivery Distance and ETA *************/
async function calculateDeliveryDistance(req, res) {
  try {
    const { pickup_latitude, pickup_longitude, deliver_latitude, deliver_longitude } = req.body;

    const result = await getDistanceAndDurationByCoordsWithRetry(
      pickup_latitude,
      pickup_longitude,
      deliver_latitude,
      deliver_longitude
    );

    return successResponse(res, {
      message: "Distance and ETA calculated successfully",
      ...result,
    }, 200);

  } catch (error) {
    console.error("Error in calculateDeliveryDistance:", error);
    return errorResponse(res, "Failed to calculate distance and ETA", 500);
  }
}

/**************** Get Delivery Package Base Price *************/
async function getPackageBasePrice(req, res) {
  try {
    const { pickup_latitude, pickup_longitude, deliver_latitude, deliver_longitude, package_weight } = req.body;

    // Validate coordinates
    if (!pickup_latitude || !pickup_longitude || !deliver_latitude || !deliver_longitude) {
      return errorResponse(res, "All coordinates are required", 400);
    }

    // Try to get distance with retry mechanism
    let result;
    try {
      result = await getDistanceAndDurationByCoordsWithRetry(
        pickup_latitude,
        pickup_longitude,
        deliver_latitude,
        deliver_longitude
      );
    } catch (distanceError) {
      console.error("Distance calculation failed:", distanceError.message);
      
      // Fallback: Calculate rough distance using Haversine formula
      const roughDistance = calculateHaversineDistance(
        pickup_latitude, 
        pickup_longitude, 
        deliver_latitude, 
        deliver_longitude
      );
      
      result = {
        origin: { lat: pickup_latitude, lng: pickup_longitude },
        destination: { lat: deliver_latitude, lng: deliver_longitude },
        distanceKm: roughDistance.distanceKm,
        distanceMiles: roughDistance.distanceMiles,
        durationMin: roughDistance.estimatedDuration,
        note: "Estimated distance (Google Maps API unavailable)"
      };
    }

    const deliveryPackageBasePrice = await DeliveryPackageBasePrice.findByPk(1);

    const processingRate = 2.9 / 100;
    const fixedFee = 0.30;
    const taxRate = 5 / 100;
    
    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.package_delivery) : 5.0; // Default 5%

        
    const basePriceWithoutTax = (result.distanceMiles * parseFloat(deliveryPackageBasePrice.per_mile)) + (package_weight * parseFloat(deliveryPackageBasePrice.per_pound));
    const platformTax = taxRate * basePriceWithoutTax;
    const platformBase = (processingRate * (basePriceWithoutTax + platformTax)) + fixedFee;
    const calculatedBasePrice = parseFloat((basePriceWithoutTax + platformTax + platformBase).toFixed(2));
    
    // Calculate commission from rental charges total price
    const commissionCalculation = StripeService.calculateCommission(calculatedBasePrice, commissionPercentage);    
    const calculatedBasePriceWithCommission = parseFloat((commissionCalculation.commissionAmount + calculatedBasePrice).toFixed(2));


    const requesterUserId = req.user.id;

    let deliverySender = null;
    deliverySender = await DeliverySender.findOne({
      where: { 
        user_id: requesterUserId,
        status: { [Op.in]: ["pending", "in_progress", "accepted"] }
      },
    });

    return successResponse(res, {
      message: "Distance and ETA calculated successfully",
      calculatedBasePrice:calculatedBasePriceWithCommission,
      deliverySenderId: deliverySender ? deliverySender.id : null,
      // ...result,.
    }, 200);

  } catch (error) {
    console.error("Error in getPackageBasePrice:", error);
    return errorResponse(res, "Failed to calculate distance and ETA", 500);
  }
}

/**
 * Calculate rough distance using Haversine formula as fallback
 */
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distanceKm = R * c;
  
  return {
    distanceKm: parseFloat(distanceKm.toFixed(2)),
    distanceMiles: parseFloat((distanceKm * 0.621371).toFixed(2)),
    estimatedDuration: parseFloat((distanceKm * 2).toFixed(1)) // Rough estimate: 2 min per km
  };
}

/**
 * Get Delivery Sender full details for the requesting user
 */
async function getDeliveryRequestPackageDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    const deliverySender = await DeliverySender.findOne({
      where: { id: parsedId, user_id: requesterUserId ,status:'accepted'},
      attributes: ['id','user_id','assigned_agent_id','offer_fare_amount','otp','status'],
      include: [
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id'],
          where: { status: 'active' },
          required: false
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id','user_id','car_type','vehicle_name','vehicle_number','model_year','package_weight','status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address','phone_no']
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

/**
 * Get Delivery History List
 */
async function getHistoryList(req, res) {
  try {
    const requesterUserId = req.user.id;

    // Pagination params
    let { page = 1, limit = 10 } = req.query;
    page = Math.max(parseInt(page) || 1, 1);      // Ensure >= 1
    limit = Math.max(parseInt(limit) || 10, 1);   // Ensure >= 1
    const offset = (page - 1) * limit;

    const { count, rows } = await DeliverySender.findAndCountAll({
      where: { user_id: requesterUserId, status: 'completed' },
      attributes: [
        'id',
        'user_id',
        'pickup_from_address',
        'deliver_to_address',
        'offer_fare_amount',
        'status',
        'created_at'
      ],
      include: [
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id', 'user_id'],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address','phone_no']
            }
          ]
        }
      ],
      limit,
      offset,
      order: [['created_at', 'DESC']] // Show latest first
    });

    return successResponse(res, {
      totalItems: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      pageSize: limit,
      history: rows
    }, 200);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


/**************** Get Package History Details *************/
async function getPackageHistoryDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    const deliverySender = await DeliverySender.findOne({
      where: { id: parsedId,status:'completed'},
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address','phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id','user_id','car_type','vehicle_name','vehicle_number','model_year','package_weight','status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address','phone_no']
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

/**************** Get Package History Details *************/
async function getRunningRequestDetails(req, res) {
  try {
    const requesterUserId = req.user.id;

    const deliverySender = await DeliverySender.findOne({
      where: { 
        user_id: requesterUserId,
        status: { [Op.in]: ["pending", "in_progress", "accepted"] }
      },
      include: [
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id','user_id','car_type','vehicle_name','vehicle_number','model_year','package_weight','status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address','phone_no']
            }
          ]
        }
      ]
    });

    if (!deliverySender) {
      const data = deliverySender ? deliverySender : {};
      return successResponse(res, data, 200);
    }

    return successResponse(res, deliverySender, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

module.exports = {
  createDeliverySenderRequest,
  uploadPackageImage,
  deleteUploadedDeliveryImage,
  getBiddingRequestList,
  getDeliverySenderDetails,
  calculateDeliveryDistance,
  getPackageBasePrice,
  getDeliveryRequestPackageDetails,
  attachPaymentMethodForDelivery,
  getHistoryList,
  getPackageHistoryDetails,
  getRunningRequestDetails,
};
