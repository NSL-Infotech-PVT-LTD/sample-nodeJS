require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const { AdminDeviceToken, User, CarType, DeliveryAgent, DeliveryAgentVehicleImage, DeliveryAgentVehicleDocumentImage, UnuploadedImage, DeliverySender, DeliveryBids, DeliverySenderPackageImage, StripeTransfer, EarningHistory } = require('../../models');
const { getIo } = require('../../config/services/socket');

const firebaseService = require('../../config/services/firebaseService');

// Configure Cloudinary
const cloudinary = require("cloudinary").v2;
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const { Op, where } = require('sequelize');
const moment = require('moment-timezone');

function generateOTP() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

/********************* Get All Car Types *****************************/
async function getCarTypesList(req, res) {
  try {
    const carTypes = await CarType.findAll({
      where: { status: 'active', is_for_delivery: '1' },
      // order: [['createdAt', 'DESC']],
    });

    return successResponse(res, carTypes, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Create Delivery Agent *****************************/
async function createDeliveryAgent(req, res) {
  try {
    const user_id = req.user.id;
    const {
      car_type,
      vehicle_name,
      vehicle_number,
      model_year,
      package_weight,
      public_ids
    } = req.body;

    // Prepare delivery agent data
    const deliveryAgentData = {
      user_id,
      car_type,
      vehicle_name,
      vehicle_number,
      model_year,
      package_weight,
      status: 'waiting'
    };

    // Create delivery agent
    const deliveryAgent = await DeliveryAgent.create(deliveryAgentData);

    // If public_ids are provided, link images
    if (Array.isArray(public_ids) && public_ids.length > 0) {
      const unuploadedImages = await UnuploadedImage.findAll({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });

      const deliveryAgentImageData = unuploadedImages.map(img => ({
        delivery_agent_id: deliveryAgent.id,
        image: img.image,
        public_id: img.public_id,
        status: 'active'
      }));

      // Bulk create delivery agent vehicle images
      await DeliveryAgentVehicleImage.bulkCreate(deliveryAgentImageData);

      // Cleanup: delete those unuploaded images
      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });
    }

    // Check and update user's wants_to_deliver_package if it's '0'
    const user = await User.findByPk(user_id);
    if (user && user.wants_to_deliver_package == '0') {
      user.wants_to_deliver_package = '1';
      await user.save();
    }

    return successResponse(res, { message: 'Delivery Agent created successfully', deliveryAgent }, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/************** Upload Images According to Type *********************/
async function uploadDeliveryImage(req, res) {
  try {
    const user_id = req.user.id;
    const { type } = req.body;

    if (!req.file) {
      return errorResponse(res, 'Image file is required', 422);
    }

    if (!type) {
      return errorResponse(res, 'type is required', 422);
    }

    // Determine the folder based on type
    let folder;
    switch (type) {
      case 'delivery_agent_vehicle':
        folder = 'delivery_agent/vehicle/images';
        break;
      case 'delivery_agent_document':
        folder = 'delivery_agent/document/images';
        break;
      case 'delivery_agent_govt_id_document':
        folder = 'delivery_agent/document/images';
        break;
      case 'delivery_agent_parcel_image':
        folder = 'delivery_agent/parcel/images';
        break;
      default:
        return errorResponse(res, 'Invalid type provided', 422);
    }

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
      message: 'Delivery Agent image uploaded successfully',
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
      message: 'Delivery Agent image deleted successfully',
      public_id,
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Upload Delivery Agent Document **************************/
async function uploadDeliveryAgentDocument(req, res) {
  try {
    const user_id = req.user.id;
    const { delivery_agent_id, public_ids } = req.body;

    if (!Array.isArray(public_ids) || public_ids.length === 0) {
      return errorResponse(res, 'public_ids must be a non-empty array', 422);
    }

    if (!delivery_agent_id) {
      return errorResponse(res, 'Delivery Agent Id is required', 422);
    }

    // Check if delivery agent exists
    const deliveryAgent = await DeliveryAgent.findByPk(delivery_agent_id);
    if (!deliveryAgent) {
      return errorResponse(res, 'Delivery Agent not found', 404);
    }

    // Find all matching UnuploadedImages
    const unuploadedImages = await UnuploadedImage.findAll({
      where: {
        public_id: public_ids,
        user_id: user_id
      }
    });

    if (unuploadedImages.length === 0) {
      return errorResponse(res, 'No matching unuploaded images found', 404);
    }

    // Create DeliveryAgentVehicleDocumentImage
    const deliveryAgentVehicleDocumentImage = await Promise.all(
      unuploadedImages.map(image =>
        DeliveryAgentVehicleDocumentImage.create({
          delivery_agent_id,
          image: image.image,
          public_id: image.public_id,
          status: 'active'
        })
      )
    );

    // Cleanup: Delete from UnuploadedImage
    await UnuploadedImage.destroy({
      where: {
        public_id: public_ids,
        user_id: user_id
      }
    });

    // Update DeliveryAgent status
    await DeliveryAgent.update(
      { status: "document_uploaded" },
      { where: { id: delivery_agent_id } }
    );

    const data = {
      message: 'Delivery Agent vehicle images uploaded successfully',
      deliveryAgent,
      images: deliveryAgentVehicleDocumentImage
    };
    return successResponse(res, data, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Upload Delivery Agent GovtId Document **************************/
async function uploadGovtIdDocument(req, res) {
  try {
    const user_id = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const {
      delivery_agent_id,
      govt_id_type,
      govt_id_number,
      govt_id_front_image,
      govt_id_back_image,
      public_ids // optional
    } = req.body;

    // Update DeliveryAgent record
    const updatedRows = await DeliveryAgent.update(
      {
        govt_id_type,
        status: 'pending'
      },
      {
        where: { id: delivery_agent_id }
      }
    );

    if (updatedRows[0] === 0) {
      return errorResponse(res, 'Delivery agent not found', 404);
    }

    // Cleanup only if public_ids is provided and non-empty
    if (public_ids && Array.isArray(public_ids) && public_ids.length > 0) {
      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id
        }
      });
    }

    // Fetch updated agent
    const updatedAgent = await DeliveryAgent.findByPk(delivery_agent_id);

    const admin_title = 'New Road Partner Registered';
    const admin_body = `New Delivery road Partner has been registered by ${user_name}. Please Accepte or Reject.`;
    const admin_action = 'new_road_partner_registered';

    const adminDeviceTokens = await AdminDeviceToken.findAll({
      attributes: ['device_token']
    });

    // Extract the device_token values into an array
    const adminDeviceTokenArray = adminDeviceTokens.map(dt => dt.device_token);
    // Sample notification data
    const admin_notification = {
      title: admin_title,
      body: admin_body,
    };

    const admin_notificationData = {
      type: 'agent_by_road_added',
      id: delivery_agent_id,
      user_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: admin_action
    };

    const admin_notificationResult = await firebaseService.sendToMultipleDevices(adminDeviceTokenArray, admin_notification, admin_notificationData, admin_action, null);

    const data = {
      message: 'Government ID uploaded successfully',
      deliveryAgent: updatedAgent
    };


    return successResponse(res, data, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Delivery Agent all details *************/
async function getDeliveryAgentDetails(req, res) {
  try {
    const { id } = req.params;

    const deliveryAgent = await DeliveryAgent.findOne({
      where: { id },
      include: [
        { model: CarType, as: 'carType', attributes: ['id', 'type', 'image'] },
        { model: DeliveryAgentVehicleImage, as: 'vehicleImages', attributes: ['id', 'image', 'public_id', 'status'] },
        { model: DeliveryAgentVehicleDocumentImage, as: 'vehicleDocumentImages', attributes: ['id', 'image', 'public_id', 'status'] },
        { model: User, as: 'user', attributes: ['id', 'name', 'profileimage', 'address', 'phone_no'] }
      ]
    });

    if (!deliveryAgent) {
      return errorResponse(res, 'Delivery Agent not found', 404);
    }

    return successResponse(res, deliveryAgent, 200);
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

    // Check if user is a delivery agent
    // const deliveryAgent = await DeliveryAgent.findOne({
    //   where: { user_id, status: { [Op.in]: ['active'] } }
    // });

    // if (!deliveryAgent) {
    //   return errorResponse(res, 'You Are not a registered delivery agent or account is not active', 422);
    // }

    // Get total count for pagination
    const totalCount = await DeliveryBids.count({
      where: {
        status: 'pending',
        user_id: user_id
      }
    });

    // Get available delivery requests for bidding
    const availableRequests = await DeliveryBids.findAll({
      where: {
        status: 'pending',
        user_id: user_id
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'phone_no']
        },
        {
          model: DeliverySender,
          as: 'deliveryRequest',
          include: [
            {
              model: DeliverySenderPackageImage,
              as: 'packageImages',
              attributes: ['id', 'image', 'public_id']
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
      message: 'Available delivery requests retrieved successfully',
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

/**************** Get Package Details *************/
async function getPackageDetails(req, res) {
  try {
    const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    // 1️⃣ Find deliveryAgentId using requesterUserId
    const deliveryAgent = await DeliveryAgent.findOne({
      where: { user_id: requesterUserId },
      attributes: ['id']
    });

    if (!deliveryAgent) {
      return errorResponse(res, 'Delivery agent not found', 404);
    }

    const deliveryAgentId = deliveryAgent.id;

    // 2️⃣ Find DeliverySender including accepted bid_id
    const deliverySender = await DeliverySender.findOne({
      where: {
        id: parsedId,
        assigned_agent_id: deliveryAgentId,
        // status: 'accepted'
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: [
            'id', 'user_id', 'car_type', 'vehicle_name',
            'vehicle_number', 'model_year', 'package_weight', 'status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
            }
          ]
        },
        // ✅ use 'bids' alias, but filter
        {
          model: DeliveryBids,
          as: 'bids',
          attributes: ['id', 'bid_amount', 'status', 'user_id'],
          where: { status: 'accepted' },
          required: false
        }
      ]
    });

    if (!deliverySender) {
      return errorResponse(res, 'Delivery Sender not found', 404);
    }

    // extract single accepted bid
    const responseData = {
      ...deliverySender.toJSON(),
      bid_id: deliverySender.bids?.length ? deliverySender.bids[0].id : null
    };


    return successResponse(res, responseData, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Request Delivery Details *************/
async function getRequestDeliveryDetails(req, res) {
  try {
    // const requesterUserId = req.user.id;
    const { id } = req.params;

    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, 'Invalid id parameter', 422);
    }

    // Find DeliverySender including accepted bid_id
    const deliverySender = await DeliverySender.findOne({
      where: {
        id: parsedId,
        status: 'pending'
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: [
            'id', 'user_id', 'car_type', 'vehicle_name',
            'vehicle_number', 'model_year', 'package_weight', 'status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
            }
          ]
        },
        // ✅ use 'bids' alias, but filter
        {
          model: DeliveryBids,
          as: 'bids',
          attributes: ['id', 'bid_amount', 'status', 'user_id'],
          where: { status: 'accepted' },
          required: false
        }
      ]
    });

    if (!deliverySender) {
      return errorResponse(res, 'Delivery Sender not found', 404);
    }

    // extract single accepted bid
    const responseData = {
      ...deliverySender.toJSON(),
      bid_id: deliverySender.bids?.length ? deliverySender.bids[0].id : null
    };


    return successResponse(res, responseData, 200);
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

    // 1️⃣ Find deliveryAgentId using requesterUserId
    const deliveryAgent = await DeliveryAgent.findOne({
      where: { user_id: requesterUserId },
      attributes: ['id']
    });

    if (!deliveryAgent) {
      return errorResponse(res, 'Delivery agent not found', 404);
    }

    const deliveryAgentId = deliveryAgent.id;

    // Pagination params
    let { page = 1, limit = 10 } = req.query;
    page = Number(page) > 0 ? Number(page) : 1;
    limit = Number(limit) > 0 ? Number(limit) : 10;
    const offset = (page - 1) * limit;

    // 2️⃣ Fetch completed deliveries assigned to this agent
    const { count, rows } = await DeliverySender.findAndCountAll({
      where: { assigned_agent_id: deliveryAgentId, status: 'completed' },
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
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
        }
      ],
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    return successResponse(
      res,
      {
        totalItems: count,
        totalPages: Math.ceil(count / limit),
        currentPage: page,
        pageSize: limit,
        history: rows
      },
      200
    );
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
      where: { id: parsedId, status: 'completed' },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
        {
          model: DeliveryAgent,
          as: 'deliveryAgent',
          attributes: ['id', 'user_id', 'car_type', 'vehicle_name', 'vehicle_number', 'model_year', 'package_weight', 'status'
          ],
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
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

    // 1️⃣ Find deliveryAgentId using requesterUserId
    const deliveryAgent = await DeliveryAgent.findOne({
      where: { user_id: requesterUserId },
      attributes: ['id']
    });

    if (!deliveryAgent) {
      const data = { delivery_agent_id: '', running_request: [] };
      return successResponse(res, data, 200);

    }

    const deliveryAgentId = deliveryAgent.id;
    let running_request = [];
    // 2️⃣ Find DeliverySender including accepted bid_id
    const deliverySender = await DeliverySender.findOne({
      where: {
        assigned_agent_id: deliveryAgentId,
        status: { [Op.in]: ["pending", "in_progress", "accepted"] }
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'name', 'profileimage', 'address', 'phone_no']
        },
        {
          model: DeliverySenderPackageImage,
          as: 'packageImages',
          attributes: ['id', 'image', 'public_id']
        },
      ]
    });

    running_request = deliverySender ? deliverySender : [];

    const data = { delivery_agent_id: deliveryAgentId, running_request };
    return successResponse(res, data, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get My Earning Lists *************/
// async function getMyEarningList(req, res) {
//   try {
//     const user_id = req.user.id;
//     const user_timezone = req.user?.timezone || 'UTC';
//     const { page = 1, limit = 10, month } = req.query;

//     const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

//     // Base condition
//     const whereCondition = {
//       user_id,
//       booking_type: "DeliverySender",
//       status: { [Op.in]: ["paid","pending"] },
//     };

//     // Month filter if provided
//     if (month) {
//       const startOfMonth = moment
//         .tz(month, "YYYY-MM", user_timezone)
//         .startOf("month")
//         .toDate();
//       const endOfMonth = moment
//         .tz(month, "YYYY-MM", user_timezone)
//         .endOf("month")
//         .toDate();

//       whereCondition.created_at = {
//         [Op.between]: [startOfMonth, endOfMonth],
//       };
//     }

//     // Fetch stripe transfers
//     const stripeTransfer = await StripeTransfer.findAndCountAll({
//       where: whereCondition,
//       attributes: ["id","transfer_id","user_id","amount","currency","destination_account_id","transfer_type","booking_id","payment_intent_id","status","created_at",
//       ],
//       limit: parseInt(limit, 10),
//       offset,
//       order: [["id", "DESC"]],
//     });

//     if (stripeTransfer.rows.length === 0) {

//       return res.status(200).json({
//         success: true,
//         data: [],
//         meta: {
//           total: 0,
//           page: parseInt(page, 10),
//           limit: parseInt(limit, 10),
//           totalPages: 0,
//           month: month || null,
//           totalEarningsCents: 0,
//           totalEarnings: 0,
//         },
//       });
//     }

//     // Fetch related DeliverySender data
//     const bookingIds = stripeTransfer.rows.map((row) => row.booking_id);

//     const bookings = await DeliverySender.findAll({
//       where: { id: bookingIds },
//       include: [{
//         model: User,
//         as: 'sender',   // ✅ match the alias in DeliverySender association
//         attributes: ['id', 'name', 'profileimage', 'address']
//       }]
//     });

//     // Map bookings by id
//     const bookingMap = {};
//     bookings.forEach((b) => {
//       bookingMap[b.id] = b;
//     });

//     // Attach booking data
//     const results = stripeTransfer.rows.map((row) => {
//       const transfer = row.toJSON();
//       transfer.booking = bookingMap[transfer.booking_id] || null;
//       return transfer;
//     });

//     // Calculate total earnings (in cents)
//     const totalEarningsCents = results.reduce(
//       (sum, item) => sum + item.amount,
//       0
//     );
//     // Convert to main unit (USD = divide by 100)
//     const totalEarnings = totalEarningsCents / 100;

//     return res.status(200).json({
//       success: true,
//       data: results,
//       meta: {
//         total: stripeTransfer.count,
//         page: parseInt(page, 10),
//         limit: parseInt(limit, 10),
//         totalPages: Math.ceil(stripeTransfer.count / parseInt(limit, 10)),
//         month: month || null,
//         totalEarningsCents,
//         totalEarnings,
//       },
//     });
//   } catch (error) {
//     console.error("Error fetching earnings list:", error);
//     return errorResponse(res, "Internal server error", 500);
//   }
// }

async function getMyEarningList(req, res) {
  try {
    const user_id = req.user.id;
    const user_timezone = req.user?.timezone || 'UTC';
    const { page = 1, limit = 10, month } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    // Base condition
    const whereCondition = {
      user_id,
      booking_type: "DeliverySender",
      status: { [Op.in]: ["paid", "pending"] },
    };

    // Month filter if provided
    if (month) {
      const startOfMonth = moment
        .tz(month, "YYYY-MM", user_timezone)
        .startOf("month")
        .toDate();
      const endOfMonth = moment
        .tz(month, "YYYY-MM", user_timezone)
        .endOf("month")
        .toDate();

      whereCondition.created_at = {
        [Op.between]: [startOfMonth, endOfMonth],
      };
    }

    // Fetch stripe transfers
    const earningHistory = await EarningHistory.findAndCountAll({
      where: whereCondition,
      attributes: [
        "id",
        "user_id",
        "amount",
        "currency",
        "earning_type",
        "booking_type",
        "booking_id",
        "status",
        "created_at",
      ],
      limit: parseInt(limit, 10),
      offset,
      order: [["id", "DESC"]],
    });

    if (earningHistory.rows.length === 0) {

      return res.status(200).json({
        success: true,
        data: [],
        meta: {
          total: 0,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          totalPages: 0,
          month: month || null,
          totalEarningsCents: 0,
          totalEarnings: 0,
        },
      });
    }

    // Fetch related DeliverySender data
    const bookingIds = earningHistory.rows.map((row) => row.booking_id);

    const bookings = await DeliverySender.findAll({
      where: { id: bookingIds },
      include: [{
        model: User,
        as: 'sender',   // ✅ match the alias in DeliverySender association
        attributes: ['id', 'name', 'profileimage', 'address']
      }]
    });

    // Map bookings by id
    const bookingMap = {};
    bookings.forEach((b) => {
      bookingMap[b.id] = b;
    });

    // Attach booking data
    const results = earningHistory.rows.map((row) => {
      const transfer = row.toJSON();
      transfer.booking = bookingMap[transfer.booking_id] || null;
      return transfer;
    });

    // Calculate total earnings (in cents)
    const totalEarningsCents = results.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    // Convert to main unit (USD = divide by 100)
    const totalEarnings = totalEarningsCents / 100;

    return res.status(200).json({
      success: true,
      data: results,
      meta: {
        total: earningHistory.count,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        totalPages: Math.ceil(earningHistory.count / parseInt(limit, 10)),
        month: month || null,
        totalEarningsCents,
        // totalEarnings,
        totalEarnings: totalEarningsCents || 0,

      },
    });
  } catch (error) {
    console.error("Error fetching earnings list:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Get My Earning Details *************/
// async function getEarningDetails(req, res) {
//   try {
//     const user_id = req.user.id;
//     const { id } = req.params; // StripeTransfer ID

//     // Find transfer belonging to logged-in user
//     const transfer = await StripeTransfer.findOne({
//       where: {
//         id,
//         user_id,
//         booking_type: "DeliverySender",
//         status: { [Op.in]: ["paid","pending"] },
//       },
//       attributes: [
//         "id",
//         "transfer_id",
//         "user_id",
//         "amount",
//         "currency",
//         "destination_account_id",
//         "transfer_type",
//         "booking_id",
//         "payment_intent_id",
//         "status",
//         "created_at",
//       ],
//     });

//     if (!transfer) {
//       return res.status(404).json({
//         success: false,
//         message: "Transfer not found",
//       });
//     }

//     // Fetch booking details with correct alias
//     const booking = await DeliverySender.findOne({
//       where: { id: transfer.booking_id },
//       include: [
//         {
//           model: User,
//           as: 'sender',  // ✅ must match association
//           attributes: ['id', 'name', 'profileimage', 'address']
//         },
//         // {
//         //   model: DeliveryAgent,
//         //   as: 'deliveryAgent',  // ✅ fixed alias
//         //   attributes: [
//         //     'id', 'user_id', 'vehicle_name', 'vehicle_number', 'status'
//         //   ],
//         //   include: [
//         //     {
//         //       model: User,
//         //       as: 'user', // ✅ DeliveryAgent belongsTo User
//         //       attributes: ['id', 'name', 'profileimage']
//         //     }
//         //   ]
//         // }
//       ]
//     });

//     const result = transfer.toJSON();
//     result.booking = booking ? booking.toJSON() : null;

//     return res.status(200).json({
//       success: true,
//       data: result,
//     });
//   } catch (error) {
//     console.error("Error fetching Stripe transfer details:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Internal server error",
//     });
//   }
// }

async function getEarningDetails(req, res) {
  try {
    const user_id = req.user.id;
    const { id } = req.params; // StripeTransfer ID

    // Find transfer belonging to logged-in user
    const transfer = await EarningHistory.findOne({
      where: {
        id,
        user_id,
        booking_type: "DeliverySender",
      },
      attributes: [
        "id",
        "user_id",
        "amount",
        "currency",
        "earning_type",
        "booking_type",
        "booking_id",
        "status",
        "created_at",
      ],
    });

    if (!transfer) {
      return res.status(404).json({
        success: false,
        message: "Transfer not found",
      });
    }

    // Fetch booking details with correct alias
    const booking = await DeliverySender.findOne({
      where: { id: transfer.booking_id },
      include: [
        {
          model: User,
          as: 'sender',  // ✅ must match association
          attributes: ['id', 'name', 'profileimage', 'address']
        },
      ]
    });

    const result = transfer.toJSON();
    result.booking = booking ? booking.toJSON() : null;

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error fetching Stripe transfer details:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}

module.exports = {
  getCarTypesList,
  createDeliveryAgent,
  uploadDeliveryImage,
  deleteUploadedDeliveryImage,
  uploadDeliveryAgentDocument,
  uploadGovtIdDocument,
  getDeliveryAgentDetails,
  getBiddingRequestList,
  getPackageDetails,
  getHistoryList,
  getPackageHistoryDetails,
  getRequestDeliveryDetails,
  getRunningRequestDetails,
  getMyEarningList,
  getEarningDetails,
};
