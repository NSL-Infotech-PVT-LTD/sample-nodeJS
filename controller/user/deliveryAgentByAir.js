require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');
const firebaseService = require('../../config/services/firebaseService');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const { AdminDeviceToken,DeviceToken, User, CarBooking,CarType, DeliveryAgentByAir,DeliverySenderByAir, DeliveryAgentMultipleFlights, UnuploadedImage, DeliveryAgentFlightTickets ,DeliveryBidsByAir,DeliverSenderByAirPackageImage,CommissionPercentage,StripeTransfer,EarningHistory } = require('../../models');
const { getIo } = require('../../config/services/socket');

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

/********************* Create Delivery Agent By Air *****************************/
async function createDeliveryAgentByAir(req, res) {
  try {
    const user_id = req.user.id;
    const {
      flight_details
    } = req.body;

    if (!Array.isArray(flight_details) || flight_details.length === 0) {
      return errorResponse(res, 'At least one flight detail is required', 422);
    }

    // ✅ Extract first departure and last arrival
    const firstFlight = flight_details[0];
    const lastFlight = flight_details[flight_details.length - 1];

    // ✅ Create DeliveryAgentByAir with summarized journey info
    const deliveryAgent = await DeliveryAgentByAir.create({
      user_id,
      departure_from: firstFlight.departure_from_code,
      departure_from_latitude: firstFlight.departure_from_latitude,
      departure_from_longitude: firstFlight.departure_from_latitude,
      departure_date: firstFlight.departure_date,
      departure_time: firstFlight.departure_time,
      arrival_at: lastFlight.arrival_at_code,
      arrival_at_longitude: lastFlight.departure_from_latitude,
      arrival_at_latitude: lastFlight.departure_from_latitude,
      arrival_date: lastFlight.arrival_date,
      arrival_time: lastFlight.arrival_time,
      status: 'draft'
    });

    // ✅ Insert all flights into DeliveryAgentMultipleFlights
    const flightsData = flight_details.map(flight => ({
      delivery_agent_by_air_id: deliveryAgent.id,
      departure_from: flight.departure_from,
      departure_from_latitude:flight.departure_from_latitude,
      departure_from_longitude:flight.departure_from_longitude,
      departure_date: flight.departure_date,
      departure_time: flight.departure_time,
      arrival_at: flight.arrival_at,
      arrival_at_latitude:flight.arrival_at_latitude,
      arrival_at_longitude:flight.arrival_at_longitude,
      arrival_date: flight.arrival_date,
      arrival_time: flight.arrival_time,
      airline_name: flight.airline_name,
      flight_number: flight.flight_number,
      booking_reference: flight.booking_reference,
      status: 'draft'
    }));

    await DeliveryAgentMultipleFlights.bulkCreate(flightsData);

    // ✅ Update user wants_to_deliver_package
    const user = await User.findByPk(user_id);
    if (user && user.wants_to_deliver_package_by_air === '0') {
      user.wants_to_deliver_package_by_air = '1';
      await user.save();
    }

    return successResponse(
      res,
      { message: 'Delivery Agent  created successfully', deliveryAgent },
      201
    );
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
      case 'delivery_agent_flight_ticket':
        folder = 'delivery_agent/flight_ticket/images';
        break;
      case 'delivery_agent_passport_image':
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
      message: 'Delivery Agent flight ticket image uploaded successfully',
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
      return errorResponse(res, 'Image not found or not owned by user', 422);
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
// async function uploadFlightTickets(req, res) {
//   try {
//     const user_id = req.user.id;
//     const { delivery_agent_by_air_id, public_ids } = req.body;

//     if (!Array.isArray(public_ids) || public_ids.length === 0) {
//       return errorResponse(res, 'public_ids must be a non-empty array', 422);
//     }

//     if (!delivery_agent_by_air_id) {
//       return errorResponse(res, 'Delivery Agent Flight Id is required', 422);
//     }
    
//     // Check if delivery agent exists
//     const deliveryAgentByAir = await DeliveryAgentByAir.findByPk(delivery_agent_by_air_id);
//     if (!deliveryAgentByAir) {
//       return errorResponse(res, 'Delivery Agent By Air not found', 404);
//     }

//     // Find all matching UnuploadedImages
//     const unuploadedImages = await UnuploadedImage.findAll({
//       where: {
//         public_id: public_ids,
//         user_id: user_id
//       }
//     });

//     if (unuploadedImages.length === 0) {
//       return errorResponse(res, 'No matching unuploaded images found', 404);
//     }

//     // Create DeliveryAgentVehicleDocumentImage
//     const deliveryAgentFlightTickets = await Promise.all(
//       unuploadedImages.map(image =>
//         DeliveryAgentFlightTickets.create({
//           delivery_agent_by_air_id,
//           image: image.image,
//           public_id: image.public_id,
//           status: 'active'
//         })
//       )
//     );

//     // Cleanup: Delete from UnuploadedImage
//     await UnuploadedImage.destroy({
//       where: {
//         public_id: public_ids,
//         user_id: user_id
//       }
//     });

//     deliveryAgentByAir.status = 'ticket_uploaded';
//     deliveryAgentByAir.save();
//     // Update DeliveryAgent status
//     // await DeliveryAgentByAir.update(
//     //   { status: "ticket_uploaded" },
//     //   { where: { id: delivery_agent_by_air_id } }
//     // );
//     await DeliveryAgentMultipleFlights.update(
//       { status: "ticket_uploaded" },
//       { where: { delivery_agent_by_air_id } }
//     );

//     const data = {
//       message: 'Delivery Agent Flight Ticket images uploaded successfully',
//       deliveryAgentByAir,
//       images: deliveryAgentFlightTickets
//     };
//     return successResponse(res, data, 201);

//   } catch (error) {
//     console.error(error);
//     return errorResponse(res, 'Internal server error', 500);
//   }
// }

async function uploadFlightTickets(req, res) {
  try {
    const user_id = req.user.id;
    const { delivery_agent_by_air_id, public_ids, image_urls } = req.body;

    if (!Array.isArray(public_ids) || public_ids.length === 0) {
      return errorResponse(res, 'public_ids must be a non-empty array', 422);
    }

    if (!delivery_agent_by_air_id) {
      return errorResponse(res, 'Delivery Agent Flight Id is required', 422);
    }

    // Check if delivery agent exists
    const deliveryAgentByAir = await DeliveryAgentByAir.findByPk(delivery_agent_by_air_id);
    if (!deliveryAgentByAir) {
      return errorResponse(res, 'Delivery Agent By Air not found', 404);
    }

    if(image_urls.length != 0){
      const data = {
        message: 'Delivery Agent Flight Ticket images uploaded successfully',
        deliveryAgentByAir,
        images: image_urls
      };
      return successResponse(res, data, 200);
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
    const deliveryAgentFlightTickets = await Promise.all(
      unuploadedImages.map(image =>
        DeliveryAgentFlightTickets.create({
          delivery_agent_by_air_id,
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

    deliveryAgentByAir.status = 'ticket_uploaded';
    deliveryAgentByAir.save();
    
    await DeliveryAgentMultipleFlights.update(
      { status: "ticket_uploaded" },
      { where: { delivery_agent_by_air_id } }
    );

    const data = {
      message: 'Delivery Agent Flight Ticket images uploaded successfully',
      deliveryAgentByAir,
      images: deliveryAgentFlightTickets
    };
    return successResponse(res, data, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Upload Delivery Agent GovtId Document **************************/
async function uploadPassportDocument(req, res) {
  try {
    const user_id = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const {
      already_exist,
      delivery_agent_by_air_id,
      public_ids // optional
    } = req.body;

    // Update DeliveryAgentByAir record
    const updatedRows = await DeliveryAgentByAir.update(
      {
        status: 'pending'
      },
      {
        where: { id: delivery_agent_by_air_id }
      }
    );

    if (updatedRows[0] === 0) {
      return errorResponse(res, 'Delivery flight agent not found', 404);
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

    // Update User record if passport already exists
    

    
    const title = 'New Air Partner Registered';
    const body = `New Delivery Air Partner has been registered by ${user_name}. Please Accepte or Reject.`;
    const action = 'new_air_partner_registered';

    const adminDeviceTokens = await AdminDeviceToken.findAll({
        attributes: ['device_token']
    });

    // Extract the device_token values into an array
    const adminDeviceTokenArray = adminDeviceTokens.map(dt => dt.device_token);
    // Sample notification data
    const notification = {
        title: title,
        body: body,
    };

    const notificationData = {
        type: 'agent_by_air_added',
        id:delivery_agent_by_air_id,
        user_id: user_id,
        // timestamp: new Date().toISOString(),
        timestamp: moment().tz(user_timezone).format(),
        action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(adminDeviceTokenArray, notification, notificationData, action, null);

    // Fetch updated agent
    const updatedAgent = await DeliveryAgentByAir.findByPk(delivery_agent_by_air_id);

    const data = {
      message: 'Passport ID uploaded successfully',
      deliveryAgentByAir: updatedAgent
    };
    return successResponse(res, data, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Delivery Agent all details *************/
async function getDeliveryAgentByAirDetails(req, res) {
  try {
    const { id } = req.params;

    const deliveryAgent = await DeliveryAgentByAir.findOne({
      where: { id },
      include: [
        {
          model: DeliveryAgentMultipleFlights,
          as: 'multipleFlights',
          attributes: ['id', 'departure_from', 'departure_date', 'departure_time', 'arrival_at', 'arrival_date', 'arrival_time', 'airline_name', 'flight_number', 'booking_reference', 'status'],
        },
        {
          model: DeliveryAgentFlightTickets,
          as: 'flightTickets',
          attributes: ['id', 'image', 'public_id', 'status'],
        },
      ],
    });

    if (!deliveryAgent) {
      return successResponse(res, [], 200);

      // return errorResponse(res, 'Delivery Agent not found', 404);
    }

    return successResponse(res, deliveryAgent, 200);
  } catch (error) {
    console.error('Error fetching Delivery Agent By Air:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** My All Flight List *************/
async function getMyAllFlightList(req, res) {
  try {
    const user_id = req.user.id;
    const { status } = req.query;

    const deliveryAgentByAir = await DeliveryAgentByAir.findAll({
      where: { status ,user_id },
      attributes: [
        'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
        'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status','created_at'
      ]
    });

    if (!deliveryAgentByAir || deliveryAgentByAir.length === 0) {
      return successResponse(res, [], 200);
    }

    return successResponse(res, deliveryAgentByAir, 200);
  } catch (error) {
    console.error('Error fetching Flight Bids List:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get All Flight Bids List *************/
async function getFlightBidsList(req, res) {
  try {
    const user_id = req.user.id;
    const { flight_id } = req.query;

    const deliveryBids = await DeliveryBidsByAir.findAll({
      where: { status: 'pending', delivery_agent_by_air_id:flight_id },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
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
          where: { user_id }, // Filter delivery agents by current user
          required: true,    // Ensures the WHERE filter is enforced in the join
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ]
        },
      ],
    });

    if (!deliveryBids || deliveryBids.length === 0) {
      return successResponse(res, [], 200);

      // return errorResponse(res, '', 404);
    }
    return successResponse(res, deliveryBids, 200);

    return successResponse(res, deliveryBids, 200);
  } catch (error) {
    console.error('Error fetching Flight Bids List:', error);
    return errorResponse(res, 'Internal server error', 500);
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
          attributes: ['id', 'user_id','sender_name','receiver_name','receiver_email_id', 'offer_fare_amount','package_instructions','sender_phone_no','receiver_phone_no','status'],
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
            }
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

/********************* Accept Bid By Delivery Agent **************************/
async function acceptFlightBidsByAgent(req, res) {
  try {
    const userId = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const { bid_id, bid_amount } = req.body;

    // Find the DeliveryBidByAir record first
    const bidRecord = await DeliveryBidsByAir.findOne({
      where: { id: bid_id },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          attributes: ['id', 'user_id', 'offer_fare_amount', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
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
        },
      ],
    });

    if (!bidRecord) {
      return errorResponse(res, 'Delivery bid not found', 422);
    }

    // Update the DeliveryBidsByAir record
    await DeliveryBidsByAir.update(
      {
        bid_amount,
        status: 'in_progress',
      },
      {
        where: { id: bid_id },
      }
    );

    let title = 'Flight Delivery Bid Accepted';
    let body = `Your delivery request from (${bidRecord.deliveryAgent.departure_from}) to (${bidRecord.deliveryAgent.arrival_at}) has been accepted by an ${user_name}.`;
    let action = "flight_bid_accepted";

    const deviceTokens = await DeviceToken.findAll({
        where: { user_id: bidRecord.deliverySender.user_id },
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
        user_id: bidRecord.deliverySender.user_id,
        // timestamp: new Date().toISOString(),
        timestamp: moment().tz(user_timezone).format(),
        action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, bidRecord.deliverySender.user_id);

    const data = {
      message: 'Bid accepted and marked as in progress successfully',
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error('Error in acceptFlightBidsByAgent:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/********************* Reject Bid By Delivery Agent **************************/
async function rejectFlightBidsByAgent(req, res) {
  try {
    const userId = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const { bid_id } = req.body;

    // Find the DeliveryBidByAir record first
    const bidRecord = await DeliveryBidsByAir.findOne({
      where: { id: bid_id },
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          attributes: ['id', 'user_id', 'offer_fare_amount', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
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
        },
      ],
    });

    if (!bidRecord) {
      return errorResponse(res, 'Delivery bid not found', 422);
    }

    // Update the DeliveryBidsByAir record
    await DeliveryBidsByAir.update(
      {
        status: 'rejected',
      },
      {
        where: { id: bid_id },
      }
    );
    
    await DeliverySenderByAir.update(
      {
        status: 'rejected',
      },
      {
        where: { id: bidRecord.deliverySender.id },
      }
    );

    let title = 'Flight Delivery Bid Rejected';
    let body = `Your delivery request from (${bidRecord.deliveryAgent.departure_from}) to (${bidRecord.deliveryAgent.arrival_at}) has been rejected by an ${user_name}.`;
    let action = "flight_bid_rejected";

    const deviceTokens = await DeviceToken.findAll({
        where: { user_id: bidRecord.deliverySender.user_id },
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
        user_id: bidRecord.deliverySender.user_id,
        // timestamp: new Date().toISOString(),
        timestamp: moment().tz(user_timezone).format(),
        action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, bidRecord.deliverySender.user_id);

    const data = {
      message: 'Bid rejected successfully',
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error('Error in acceptFlightBidsByAgent:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/**************** Get History List *************/
async function getHistoryList(req, res) {
  try {
    const user_id = req.user.id;
    const { page = 1, limit = 10 } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const deliveryBids = await DeliveryBidsByAir.findAndCountAll({
      where: { status: 'completed' },  // We want completed bids
      include: [
        {
          model: DeliverySenderByAir,
          as: 'deliverySender',
          attributes: ['id', 'user_id', 'offer_fare_amount', 'status'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'name', 'profileimage', 'address'],
            },
          ],
        },
        {
          model: DeliveryAgentByAir,
          as: 'deliveryAgent',
          where: { user_id },
          required: true,
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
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
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**************** Get My Booking List *************/
async function getMyBookingList(req, res) {
  try {
    const user_id = req.user.id;
    const { booking_status, page = 1, limit = 10 } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const deliveryBids = await DeliverySenderByAir.findAndCountAll({
      where: {
        booking_status,
        // user_id,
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
          where: { user_id }, // Filter delivery agents by current user
          required: true,    // Ensures the WHERE filter is enforced in the join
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

/*************************** Parcel Received By Agent ***************************/
async function parcelReceivedByAgent(req, res) {
  try {
    const userId = req.user.id;
    const { delivery_sender_by_air_id, delivery_agent_by_air_id, otp, public_id } = req.body;

    // Find the DeliverySenderByAir record
    const deliverySenderData = await DeliverySenderByAir.findOne({
      where: { id: delivery_sender_by_air_id },
    });

    if (!deliverySenderData) {
      return errorResponse(res, 'Delivery Sender record not found', 422);
    }

    // Check if OTP matches
    if (deliverySenderData.otp !== otp) {
      return errorResponse(res, 'Invalid OTP provided', 422);
    }

    // Handle image if public_id is provided
    let image = null;
    if (public_id) {
      const unuploadedImage = await UnuploadedImage.findOne({ where: { public_id } });
      if (unuploadedImage) {
        image = unuploadedImage.image;
        await UnuploadedImage.destroy({ where: { public_id } });
      }
    }
    // Generate new OTP
    const newDeliveryOtp = generateOTP();
    // Update delivery status
    deliverySenderData.status = 'in_progress';
    deliverySenderData.booking_status = 'ongoing';
    deliverySenderData.otp = newDeliveryOtp;
    if (image) {
      deliverySenderData.delivery_start_image = image;
    }
    await deliverySenderData.save();

    // Send OTP email to receiver_email_id
    if (deliverySenderData.receiver_email_id) {
      try {
        const emailSubject = 'Delivery OTP - Your Package is on the way!';
        const emailText = `Your delivery OTP is: ${newDeliveryOtp}\n\nThis OTP will be required when the delivery agent arrives at the destination to complete the delivery.\n\nPlease keep this OTP safe and share it with the delivery agent upon arrival.`;
        const emailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #333;">🚚 Delivery OTP</h2>
            <p>Your package is on the way!</p>
            <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
              <h1 style="color: #007bff; font-size: 32px; margin: 0;">${newDeliveryOtp}</h1>
              <p style="margin: 10px 0 0 0; color: #666;">Your Delivery OTP</p>
            </div>
            <p><strong>Important:</strong> This OTP will be required when the delivery agent arrives at the destination to complete the delivery.</p>
            <p>Please keep this OTP safe and share it with the delivery agent upon arrival.</p>
            <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 12px;">This is an automated message from your delivery service.</p>
          </div>
        `;

        const emailResult = await sendEmail(
          deliverySenderData.receiver_email_id,
          emailSubject,
          emailText,
          emailHtml
        );

        if (emailResult.success) {
          console.log(`📧 OTP email sent successfully to ${deliverySenderData.receiver_email_id}`);
        } else {
          console.error(`❌ Failed to send OTP email:`, emailResult.message);
        }

      } catch (emailError) {
        console.error('Error sending OTP email:', emailError);
      }
    } else {
      console.warn(`⚠️ No receiver email found for delivery_sender_by_air_id ${delivery_sender_by_air_id}`);
    }

    // Immediate charge from sender using saved payment method (from SetupIntent default)
    try {
      const senderUser = await User.findByPk(deliverySenderData.user_id);
      const customerId = await StripeService.ensureCustomer(senderUser);
      const amountCents = Math.round((Number(deliverySenderData.offer_fare_amount) || 0) * 100);
      if (amountCents > 0) {
        const pi = await StripeService.chargeCustomerOffSession(
          customerId,
          amountCents,
          null,
          {
            purpose: 'delivery_parcel_flight_charge',
            delivery_sender_id: deliverySenderData.delivery_sender_id.toString(),
            delivery_agent_id: deliverySenderData.assigned_agent_flight_id.toString(),
            sender_user_id: deliverySenderData.user_id.toString(),
            agent_user_id: userId.toString(),
          }
        );
      }
    } catch (chargeErr) {
      console.error('Immediate charge failed:', chargeErr);
    }
    const responseData = {
      message: 'Parcel marked as received by agent successfully',
      image,
    };

    return successResponse(res, responseData, 200);

  } catch (error) {
    console.error('Error in parcelReceivedByAgent:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/*************************** Parcel delivery completed ***************************/
async function parcelDeliveryCompleted(req, res) {
  try {
    const userId = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const { delivery_sender_by_air_id, delivery_agent_by_air_id, otp, public_id } = req.body;

    // Find the DeliverySenderByAir record
    const deliverySenderData = await DeliverySenderByAir.findOne({
      where: { id: delivery_sender_by_air_id },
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
              attributes: ['id', 'name','stripe_account_id'],
            },
          ],
        },
      ],
    });

    if (!deliverySenderData) {
      return errorResponse(res, 'Delivery Sender record not found', 422);
    }

    // Check if OTP matches
    if (deliverySenderData.otp !== otp) {
      return errorResponse(res, 'Invalid OTP provided', 422);
    }

    // Handle image if public_id is provided
    let image = null;
    if (public_id) {
      const unuploadedImage = await UnuploadedImage.findOne({ where: { public_id } });
      if (unuploadedImage) {
        image = unuploadedImage.image;
        await UnuploadedImage.destroy({ where: { public_id } });
      }
    }

    // Update delivery status
    deliverySenderData.status = 'completed';
    deliverySenderData.booking_status = 'completed';
    deliverySenderData.otp = null;
    if (image) {
      deliverySenderData.delivery_complete_image = image;
    }
    await deliverySenderData.save();

    await DeliveryBidsByAir.update(
      {
        status: 'completed',
      },
      {
        where: {
          delivery_sender_by_air_id,
          delivery_agent_by_air_id,
        }
      }
    );

    // Process payment transfer to delivery agent
    let transferAmount = 0; // Declare outside try block for error handling
    try {
      // if (deliverySenderData.assignedAgentFlight && deliverySenderData.assignedAgentFlight.user.stripe_account_id) {
      if (deliverySenderData.assignedAgentFlight) {
        // Get commission percentage
        const commissionConfig = await CommissionPercentage.findOne();
        const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.package_delivery_by_air) : 5.0; // Default 5%
        
        // Calculate commission from offer fare amount
        const offerFareAmount = parseFloat(deliverySenderData.offer_fare_amount) || 0;
        const commissionCalculation = StripeService.calculateCommission(offerFareAmount, commissionPercentage);
        
        // Calculate amount to transfer to agent (offer_fare_amount - commission)
        transferAmount = Math.round(commissionCalculation.amountAfterCommission * 100); // Convert to cents

        console.log('-------------------------------------------');
        console.log('transferAmounttransferAmount', transferAmount);
        
        // Transfer funds to delivery agent
        await StripeService.transferToCarOwner(
          transferAmount,
          deliverySenderData.assignedAgentFlight.user.stripe_account_id,
          {
            delivery_sender_id: delivery_sender_by_air_id.toString(),
            transfer_type: 'delivery_by_air_payment',
            commission_deducted: commissionCalculation.commissionAmount.toString(),
            original_amount: offerFareAmount.toString()
          },
          {
            userId: deliverySenderData.assignedAgentFlight.user_id,
            transfer_type: 'delivery_by_air_payment',
            booking_type: 'DeliverySenderByAir',
            bookingId: delivery_sender_by_air_id,
            metadata: {
              commission_percentage: commissionPercentage,
              original_amount: offerFareAmount,
              commission_amount: commissionCalculation.commissionAmount,
              transfer_amount: commissionCalculation.amountAfterCommission
            }
          }
        );
        
        console.log(`Payment transfer successful for delivery ${delivery_sender_by_air_id}: $${commissionCalculation.amountAfterCommission} transferred to agent ${deliverySenderData.assignedAgentFlight.user_id}`);
      } else {
        console.log(`No Stripe account found for delivery agent in delivery ${delivery_sender_by_air_id}`);
      }
    } catch (transferError) {
      console.error('Error processing payment transfer:', transferError);
      
      // Handle specific Stripe errors
      if (transferError.code === 'balance_insufficient') {
        console.error(`Insufficient Stripe balance for transfer. Amount: $${transferAmount/100}, Destination: ${deliverySenderData.assignedAgentFlight.user.stripe_account_id}`);
        console.error('Please add funds to your Stripe account or use test card 4000000000000077 for testing');
      } else if (transferError.type === 'StripeInvalidRequestError') {
        console.error(`Stripe request error: ${transferError.message}`);
      } else {
        console.error(`Unexpected transfer error: ${transferError.message}`);
      }
      
      // Don't fail the delivery completion if transfer fails
      // The transfer can be retried manually later
      // You might want to implement a retry mechanism or notification system here
    }

    let title = 'Parcel Delivery Completed';
    let body = `Your delivery request from ${deliverySenderData.assignedAgentFlight.departure_from} to ${deliverySenderData.assignedAgentFlight.arrival_at} has been completed by ${user_name}. Thank you for using our service.`;
    let action = "parcel_delivery_completed";

    const deviceTokens = await DeviceToken.findAll({
        where: { user_id: deliverySenderData.user_id },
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
        user_id: deliverySenderData.user_id,
        // timestamp: new Date().toISOString(),
        timestamp: moment().tz(user_timezone).format(),
        action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, deliverySenderData.user_id);


    const responseData = {
      message: 'Parcel delivery completed successfully',
      image,
    };

    return successResponse(res, responseData, 200);

  } catch (error) {
    console.error('Error in parcelDeliveryCompleted:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
};

/**************** Get My Booking List *************/
// async function getMyEarningList(req, res) {
//   try {
//     const user_id = req.user.id;
//     const user_timezone = req.user?.timezone || 'UTC';
//     const { page = 1, limit = 10, month } = req.query;

//     const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

//     // Base condition
//     const whereCondition = {
//       user_id,
//       booking_type: "DeliverySenderByAir",
//       status: { [Op.in]: ["paid"] },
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

//     // Fetch related DeliverySenderByAir data
//     const bookingIds = stripeTransfer.rows.map((row) => row.booking_id);

//     const bookings = await DeliverySenderByAir.findAll({
//       where: { id: bookingIds },
//       include: [{
//         model: User,
//         as: 'user',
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
      booking_type: "DeliverySenderByAir",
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
      attributes: ["id","user_id","amount","currency","earning_type","booking_type","booking_id","status","created_at",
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

    // Fetch related DeliverySenderByAir data
    const bookingIds = earningHistory.rows.map((row) => row.booking_id);

    const bookings = await DeliverySenderByAir.findAll({
      where: { id: bookingIds },
      include: [{
        model: User,
        as: 'user',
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
        totalEarnings :totalEarningsCents || 0,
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
//         booking_type: "DeliverySenderByAir",
//         status: { [Op.in]: ["paid"] },
//       },
//       attributes: ["id","transfer_id","user_id","amount","currency","destination_account_id","transfer_type","booking_id","payment_intent_id","status","created_at",
//       ],
//     });

//     if (!transfer) {
//       return res.status(404).json({
//         success: false,
//         message: "Transfer not found",
//       });
//     }

//     // Fetch booking details
//     const booking = await DeliverySenderByAir.findOne({
//       where: { id: transfer.booking_id },
//       include: [
//         {
//           model: User,
//           as: 'user',
//           attributes: ['id', 'name', 'profileimage', 'address']
//         },
//         {
//           model: DeliveryAgentByAir,
//           as: 'assignedAgentFlight',
//           attributes: [
//             'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
//             'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
//           ],
//         }
//       ]
//     });

//     const result = transfer.toJSON();
//     result.booking = booking || null;

//     return res.status(200).json({
//       success: true,
//       data: result,
//     });
//   } catch (error) {
//     console.error("Error fetching Stripe transfer details:", error);
//     return errorResponse(res, "Internal server error", 500);
//   }
// }

async function getEarningDetails(req, res) {
  try {
    const user_id = req.user.id;
    const { id } = req.params;

    // Find transfer belonging to logged-in user
    const transfer = await EarningHistory.findOne({
      where: {
        id,
        user_id,
        booking_type: "DeliverySenderByAir",
      },
      attributes: ["id",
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

    // Fetch booking details
    const booking = await DeliverySenderByAir.findOne({
      where: { id: transfer.booking_id },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'profileimage', 'address']
        },
        {
          model: DeliveryAgentByAir,
          as: 'assignedAgentFlight',
          attributes: [
            'id', 'user_id', 'departure_from', 'departure_date', 'departure_time',
            'arrival_at', 'arrival_date', 'arrival_time', 'passport_number', 'status'
          ],
        }
      ]
    });

    const result = transfer.toJSON();
    result.booking = booking || null;

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error fetching Stripe transfer details:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  createDeliveryAgentByAir,
  uploadDeliveryImage,
  deleteUploadedDeliveryImage,
  uploadFlightTickets,
  uploadPassportDocument,
  getDeliveryAgentByAirDetails,
  getMyAllFlightList,
  getFlightBidsList,
  getFlightBidsDetails,
  acceptFlightBidsByAgent,
  rejectFlightBidsByAgent,
  getHistoryList,
  getMyBookingList,
  parcelReceivedByAgent,
  parcelDeliveryCompleted,
  getMyEarningList,
  getEarningDetails,
};
