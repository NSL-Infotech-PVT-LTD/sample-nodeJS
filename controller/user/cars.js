require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');
const firebaseService = require('../../config/services/firebaseService');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const { AdminDeviceToken, DeviceToken, User, Car, CarType, CarImage, CarDocumentImage, UnuploadedImage, CarBooking, CarBookingDocumentImage, DamagedCarReview, DamagedCarImage, CommissionPercentage, StripeTransfer, EarningHistory } = require('../../models');
const axios = require("axios");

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
async function getAllCarTypes(req, res) {
  try {
    const carTypes = await CarType.findAll({
      where: { status: 'active', is_for_rental: '1' },
      // order: [['createdAt', 'DESC']],
    });

    return successResponse(res, carTypes, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/************** Upload Images According to Type *********************/

async function uploadCarImage(req, res) {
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
      case 'car_list':
        folder = 'car_list/images';
        break;
      case 'car_document':
        folder = 'car_document/images';
        break;
      case 'car_booking':
        folder = 'car_booking/images';
        break;
      case 'car_damage':
        folder = 'car_damage/images';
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
      message: 'Car image uploaded successfully',
      image: unuploadedImage,
    };

    return successResponse(res, data, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/************** Upload Images According to Type *********************/
async function deleteUploadedCarImage(req, res) {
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
      message: 'Image deleted successfully',
      public_id,
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Add Car For Rent *****************************/
async function addCarForRent(req, res) {
  try {
    const user_id = req.user.id;
    const {
      vehicle_name,
      description,
      pickup_address,
      pickup_latitude,
      pickup_longitude,
      vehicle_number,
      model_year,
      license_plate_no,
      car_type,
      transmission_type,
      fuel_type,
      seating_capacity,
      trunk_space,
      mileage,
      pricing,
      public_ids
    } = req.body;

    // Create a car
    const car = await Car.create({
      user_id,
      vehicle_name,
      description,
      pickup_address,
      pickup_latitude,
      pickup_longitude,
      vehicle_number,
      model_year,
      license_plate_no,
      car_type,
      transmission_type,
      fuel_type,
      seating_capacity,
      trunk_space,
      mileage,
      pricing,
    });

    // If public_ids are provided, link images
    if (Array.isArray(public_ids) && public_ids.length > 0) {
      const unuploadedImages = await UnuploadedImage.findAll({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });

      const carImageData = unuploadedImages.map(img => ({
        car_id: car.id,
        image: img.image,
        public_id: img.public_id,
        status: 'active'
      }));

      // Bulk create car images
      await CarImage.bulkCreate(carImageData);

      // Cleanup: delete those unuploaded images
      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id: user_id
        }
      });
    }

    // Check and update user's wants_to_list_car if it's '0'
    const user = await User.findByPk(user_id);
    if (user.wants_to_list_car == '0') {
      user.wants_to_list_car = '1';
      await user.save();
    }

    return successResponse(res, { message: 'Car created successfully', car }, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Upload Car Document **************************/
async function uploadCarDocument(req, res) {
  try {
    const user_id = req.user.id;
    const user_name = req.user.name;
    const user_timezone = req.user?.timezone || 'UTC';
    const { car_id, public_ids } = req.body;

    if (!Array.isArray(public_ids) || public_ids.length === 0) {
      return errorResponse(res, 'public_ids must be a non-empty array', 422);
    }

    if (!car_id) {
      return errorResponse(res, 'Car Id is required', 422);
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

    // Create CarDocumentImages
    const carDocumentImages = await Promise.all(
      unuploadedImages.map(image =>
        CarDocumentImage.create({
          car_id,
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

    // Update car status to 'pending'
    await Car.update(
      { status: 'pending' },
      { where: { id: car_id } }
    );

    const admin_title = 'New Car Registered';
    const admin_body = `New Car has been registered by ${user_name}. Please Accepte or Reject.`;
    const admin_action = 'new_car_registered';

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
      type: 'car_added',
      id: car_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: admin_action
    };

    const admin_notificationResult = await firebaseService.sendToMultipleDevices(adminDeviceTokenArray, admin_notification, admin_notificationData, admin_action, null);

    const data = {
      message: 'Car Document images uploaded successfully',
      images: carDocumentImages
    };
    return successResponse(res, data, 201);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Edit Car For Rent *****************************/
async function editCarForRent(req, res) {
  try {
    const user_id = req.user.id;
    const {
      car_id,
      vehicle_name,
      description,
      pickup_address,
      pickup_latitude,
      pickup_longitude,
      vehicle_number,
      model_year,
      license_plate_no,
      car_type,
      transmission_type,
      fuel_type,
      seating_capacity,
      trunk_space,
      mileage,
      pricing,
      public_ids,
      delete_image
    } = req.body;

    // Find car by user and id
    const car = await Car.findOne(
      {
        where: { id: car_id, user_id },
        include: [
          { model: CarType, attributes: ['id', 'type', 'image'] },
          { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
          { model: CarDocumentImage, attributes: ['id', 'image'] }, // Optional
          { model: User, attributes: ['id', 'name', 'profileimage', 'address'] }
        ]
      });
    if (!car) {
      return errorResponse(res, 'Car not found', 404);
    }

    // Prepare only provided fields for update
    const updateFields = {
      ...(vehicle_name && { vehicle_name }),
      ...(description && { description }),
      ...(pickup_address && { pickup_address }),
      ...(pickup_latitude && { pickup_latitude }),
      ...(pickup_longitude && { pickup_longitude }),
      ...(vehicle_number && { vehicle_number }),
      ...(model_year && { model_year }),
      ...(license_plate_no && { license_plate_no }),
      ...(car_type && { car_type }),
      ...(transmission_type && { transmission_type }),
      ...(fuel_type && { fuel_type }),
      ...(seating_capacity && { seating_capacity }),
      ...(trunk_space && { trunk_space }),
      ...(mileage && { mileage }),
      ...(pricing && { pricing }),

      // 👇 preserve status
      status: 'pending',
    };

    await car.update(updateFields);

    // Handle deletion of selected images
    if (Array.isArray(delete_image) && delete_image.length > 0) {
      const carImagesToDelete = await CarImage.findAll({
        where: {
          public_id: delete_image,
          car_id: car.id
        }
      });

      for (const image of carImagesToDelete) {
        if (image.public_id) {
          await cloudinary.uploader.destroy(image.public_id);
        }
      }

      await CarImage.destroy({
        where: {
          public_id: delete_image,
          car_id: car.id
        }
      });
    }

    // Add new images from public_ids
    if (Array.isArray(public_ids) && public_ids.length > 0) {
      const unuploadedImages = await UnuploadedImage.findAll({
        where: {
          public_id: public_ids,
          user_id
        }
      });

      const carImageData = unuploadedImages.map(img => ({
        car_id: car.id,
        image: img.image,
        public_id: img.public_id,
        status: 'active'
      }));

      await CarImage.bulkCreate(carImageData);

      await UnuploadedImage.destroy({
        where: {
          public_id: public_ids,
          user_id
        }
      });
    }

    // return successResponse(res, { message: 'Car updated successfully', car }, 200);
    // Convert car to plain object and ensure car_type is an integer
    const updatedCar = car.toJSON();
    if (updatedCar.car_type) {
      updatedCar.car_type = parseInt(updatedCar.car_type, 10);
    }

    return successResponse(res, updatedCar, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Delete Car For Rent *****************************/
async function deleteCarForRent(req, res) {

  try {
    const user_id = req.user.id;
    const car_id = req.params.id;

    // Find the car
    const car = await Car.findOne({ where: { id: car_id, user_id } });
    if (!car) {
      return errorResponse(res, 'Car not found', 404);
    }

    // Fetch associated images
    const [images, documentImages] = await Promise.all([
      CarImage.findAll({ where: { car_id } }),
      CarDocumentImage.findAll({ where: { car_id } })
    ]);

    // Delete all associated images from Cloudinary
    const cloudinaryDeletions = [
      ...documentImages.map(img => img.public_id).filter(Boolean),
      ...images.map(img => img.public_id).filter(Boolean)
    ];

    for (const publicId of cloudinaryDeletions) {
      await cloudinary.uploader.destroy(publicId);
    }

    // Delete records from DB
    await Promise.all([
      CarDocumentImage.destroy({ where: { car_id } }),
      CarImage.destroy({ where: { car_id } }),
      Car.destroy({ where: { id: car_id } })
    ]);

    return successResponse(res, { message: 'Car and associated images deleted successfully' }, 200);
  } catch (error) {
    console.error('Error deleting car:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* List My Car For Rent *****************************/
async function getMyCarList(req, res) {
  try {
    const user_id = req.user.id;
    const { status, car_type } = req.query; // optional filters

    // Build where clause dynamically
    const whereClause = { user_id };
    if (status) whereClause.status = status;
    if (car_type) whereClause.car_type = car_type;

    const cars = await Car.findAll({
      where: whereClause,
      include: [
        { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    return successResponse(res, cars);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* List Car For Rent *****************************/
async function getAllCarList(req, res) {
  try {

    const cars = await Car.findAll({
      include: [
        { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
      ],
      order: [['createdAt', 'DESC']],
    });

    return successResponse(res, cars);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Car all detials *************/
async function getCarDetails(req, res) {
  try {
    const { id } = req.params;

    const car = await Car.findOne({
      where: { id },
      include: [
        { model: CarType, attributes: ['id', 'type', 'image'] },
        { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
        { model: CarDocumentImage, attributes: ['id', 'image'] }, // Optional
        { model: User, attributes: ['id', 'name', 'profileimage', 'address'] }
      ]
    });

    if (!car) {
      return errorResponse(res, 'Car not found', 404);
    }

    return successResponse(res, car, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Car Booking Request *************/
// async function getCarBookingRequest(req, res) {
//   try {
//     const ownerId = req.user.id;

//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const offset = (page - 1) * limit;

//     const { count, rows: bookings } = await CarBooking.findAndCountAll({
//       where: {
//         status: 'pending',
//         user_id: { [Op.ne]: ownerId }
//       },
//       include: [
//         {
//           model: Car,
//           attributes: ['id', 'vehicle_name', 'status'],
//           where: { user_id: ownerId },
//           include: [
//             {
//               model: CarImage,
//               attributes: ['id', 'image', 'public_id', 'status']
//             }
//           ]
//         },
//         {
//           model: User,
//           attributes: ['id', 'name', 'email']
//         }
//       ],
//       limit: limit,
//       offset: offset,
//       order: [['createdAt', 'DESC']]
//     });

//     // Calculate total earnings from pending bookings (adjust if needed)
//     const totalEarnings = bookings.reduce((sum, booking) => {
//       return sum + parseFloat(booking.payment_price || 0);
//     }, 0);

//     // Format today's date 
//     const today =  moment().format('D MMMM YYYY'); 

//     const totalMyCars = await Car.count({ where: { user_id: ownerId, status: 'active' } });
//     return successResponse(res, {
//       currentPage: page,
//       perPage: limit,
//       totalRecords: count,
//       totalPages: Math.ceil(count / limit),
//       totalEarnings,
//       totalMyCars,
//       today,
//       results: bookings
//     }, 200);

//   } catch (error) {
//     console.error(error);
//     return errorResponse(res, 'Internal server error', 500);
//   }
// }

async function getCarBookingRequest(req, res) {
  try {
    const ownerId = req.user.id;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await CarBooking.findAndCountAll({
      // where: {
      //   status: 'pending',
      //   user_id: { [Op.ne]: ownerId }
      // },
      where: {
        [Op.or]: [
          { status: 'pending' },
          {
            [Op.and]: [
              { extension_status: 'pending' },
              { extension_drop_datetime: { [Op.ne]: null } } // only if not null
            ]
          }
        ],
        user_id: { [Op.ne]: ownerId }
      },
      // where: {
      //   [Op.or]: [
      //     { status: 'pending' },
      //     { extension_status: 'pending' }
      //   ],
      //   user_id: { [Op.ne]: ownerId }
      // },
      include: [
        {
          model: Car,
          attributes: ['id', 'vehicle_name', 'status', 'pricing'],
          where: { user_id: ownerId },
          required: true, // Ensures only cars owned by current owner are considered
          include: [
            {
              model: CarImage,
              attributes: ['id', 'image', 'public_id', 'status']
            }
          ]
        },
        {
          model: User,
          attributes: ['id', 'name', 'email']
        }
      ],
      limit,
      offset,
      order: [['createdAt', 'DESC']]
    });

    // Calculate total earnings from the returned bookings
    // const totalEarnings = bookings.reduce((sum, booking) => {
    //   return sum + parseFloat(booking.payment_price || 0);
    // }, 0);

    const totalEarnings = 0;

    const today = moment().format('D MMMM YYYY');

    const totalMyCars = await Car.count({ where: { user_id: ownerId, status: 'active' } });

    return successResponse(res, {
      currentPage: page,
      perPage: limit,
      totalRecords: count,
      totalMyCars,
      totalPages: Math.ceil(count / limit),
      totalEarnings,
      today,
      results: bookings
    }, 200);

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Approved Or Reject Booking Request *************/
async function approvedRejectBookingRequest(req, res) {
  try {
    const { booking_id, status, is_extention_request } = req.body;
    const user_id = req.user.id;
    const user_timezone = req.user?.timezone || 'UTC';

    // Validate status value
    const validStatuses = ["accept", "reject"];

    if (!validStatuses.includes(status)) {
      return errorResponse(res, "Invalid status value. Must be 'accept' or 'reject'", 422);
    }

    // Find the booking by ID with car details
    const booking = await CarBooking.findOne({
      where: { id: booking_id },
      include: [
        {
          model: Car,
          required: true,
          attributes: ['id', 'user_id', 'vehicle_name', 'vehicle_number']
        }
      ]
    });

    if (!booking) {
      return errorResponse(res, "Booking not found", 404);
    }

    // Check if the current user owns the car
    if (booking.Car.user_id !== user_id) {
      return errorResponse(res, "You can only approve/reject bookings for your own cars", 403);
    }

    // Check if booking is already processed
    if (booking.status !== 'pending' && is_extention_request == '0') {
      return errorResponse(res, `Booking is already ${booking.status}. Cannot modify.`, 422);
    }
    // Check if booking is already processed
    if (booking.extension_status !== 'pending' && is_extention_request == '1') {
      return errorResponse(res, `Booking is already ${booking.extension_status}. Cannot modify.`, 422);
    }

    let title = "Test Notification";
    let body = "This is a test push notification from RentNDeliver API";
    let action = "test_notification";
    // Update Booking status and generate OTP if accepted
    if (is_extention_request == '0') {
      if (status == "accept") {

        title = 'Booking Accepted';
        body = `Your booking request has been accepted for ${booking.Car.vehicle_name} (${booking.Car.vehicle_number}) `;
        action = "car_booking_accepted";

        const otp = generateOTP();
        await booking.update({ status, otp });
        console.log(`Generated OTP for booking ${booking_id}: ${otp}`);

        // Handle advance rental payment if exists
        if (booking.advance_rental_payment_intent_id) {
          try {
            // Check if advance rental payment can be captured
            const eligibility = await StripeService.checkCaptureEligibility(booking.advance_rental_payment_intent_id);

            if (eligibility.canCapture) {
              // First capture the payment
              const captured = await StripeService.capturePaymentIntent(booking.advance_rental_payment_intent_id);
              await booking.update({ advance_rental_payment_status: captured.status });
              console.log(`Advance rental payment captured for booking ${booking_id}: ${captured.status}`);
            } else {
              console.log(`Advance rental payment not eligible for capture: ${eligibility.reason}`);
            }
          } catch (error) {
            console.error('Error handling advance rental payment intent:', error);
            // Don't fail the main request if payment capture fails
          }
        }
      } else {

        title = 'Booking Rejected';
        body = `Your booking request has been rejected for ${booking.Car.vehicle_name} (${booking.Car.vehicle_number}) `;
        action = "car_booking_rejected";


        await booking.update({ status: 'reject', booking_status: 'cancel' });

        // Cancel advance rental payment intent if exists
        if (booking.advance_rental_payment_intent_id) {
          try {
            await StripeService.cancelPaymentIntent(booking.advance_rental_payment_intent_id);
            await booking.update({ advance_rental_payment_status: 'canceled' });
            cancelledIntents.push(`advance_rental_${booking.id}`);
            console.log(`Cancelled advance rental payment intent: ${booking.advance_rental_payment_intent_id}`);
          } catch (error) {
            console.error('Error canceling advance rental payment intent:', error);
          }
        }

        // Cancel rental payment intent if exists
        if (booking.rental_payment_intent_id) {
          try {
            await StripeService.cancelPaymentIntent(booking.rental_payment_intent_id);
            await booking.update({ rental_payment_status: 'canceled' });
            cancelledIntents.push(`rental_${booking.id}`);
            console.log(`Cancelled rental payment intent: ${booking.rental_payment_intent_id}`);
          } catch (error) {
            console.error('Error canceling rental payment intent:', error);
          }
        }

        // Cancel security payment intent if exists
        if (booking.security_payment_intent_id) {
          try {
            await StripeService.cancelPaymentIntent(booking.security_payment_intent_id);
            await booking.update({ security_payment_status: 'canceled' });
            cancelledIntents.push(`security_${booking.id}`);
            console.log(`Cancelled security payment intent: ${booking.security_payment_intent_id}`);
          } catch (error) {
            console.error('Error canceling security payment intent:', error);
          }
        }

      }
    } else {

      title = 'Booking Extention Request';
      body = `Your booking extention request has been ${status} for ${booking.Car.vehicle_name} (${booking.Car.vehicle_number}) `;
      if (status == "accept") {
        action = "accept_booking_extention_request";
      } else {
        action = "reject_booking_extention_request";
      }
      // Extension request handling
      await booking.update({ extension_status: status });
    }

    // If booking is approved, cancel all other pending bookings for the same car
    if (status == "accept" && is_extention_request == '0') {
      try {
        // Find all other pending bookings for the same car that are not this booking
        const otherBookings = await CarBooking.findAll({
          where: {
            car_id: booking.car_id,
            id: { [Op.ne]: booking_id }, // Exclude current booking
            status: 'pending' // Only pending bookings
          }
        });

        const cancelledIntents = [];

        // Cancel payment intents for all other bookings
        for (const otherBooking of otherBookings) {
          console.log(`Cancelling payment intents for booking ${otherBooking.id} (car ${booking.car_id})`);

          // Cancel advance rental payment intent if exists
          if (otherBooking.advance_rental_payment_intent_id) {
            try {
              await StripeService.cancelPaymentIntent(otherBooking.advance_rental_payment_intent_id);
              await otherBooking.update({ advance_rental_payment_status: 'canceled' });
              cancelledIntents.push(`advance_rental_${otherBooking.id}`);
              console.log(`Cancelled advance rental payment intent: ${otherBooking.advance_rental_payment_intent_id}`);
            } catch (error) {
              console.error('Error canceling advance rental payment intent:', error);
            }
          }

          // Cancel rental payment intent if exists
          if (otherBooking.rental_payment_intent_id) {
            try {
              await StripeService.cancelPaymentIntent(otherBooking.rental_payment_intent_id);
              await otherBooking.update({ rental_payment_status: 'canceled' });
              cancelledIntents.push(`rental_${otherBooking.id}`);
              console.log(`Cancelled rental payment intent: ${otherBooking.rental_payment_intent_id}`);
            } catch (error) {
              console.error('Error canceling rental payment intent:', error);
            }
          }

          // Cancel security payment intent if exists
          if (otherBooking.security_payment_intent_id) {
            try {
              await StripeService.cancelPaymentIntent(otherBooking.security_payment_intent_id);
              await otherBooking.update({ security_payment_status: 'canceled' });
              cancelledIntents.push(`security_${otherBooking.id}`);
              console.log(`Cancelled security payment intent: ${otherBooking.security_payment_intent_id}`);
            } catch (error) {
              console.error('Error canceling security payment intent:', error);
            }
          }

          // Update other booking status to rejected
          await otherBooking.update({
            status: 'reject',
            booking_status: 'cancel'
          });
        }

        console.log(`Booking ${booking_id} approved. Cancelled ${cancelledIntents.length} payment intents from ${otherBookings.length} other bookings.`);
      } catch (error) {
        console.error('Error cancelling other payment intents:', error);
        // Don't fail the main request if cancellation fails
      }
    }

    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: booking.user_id },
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
      booking_id: booking_id,
      car_id: booking.car_id,
      booking_user_id: booking.user_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, booking.user_id);

    // Prepare response data
    const responseData = {
      message: `Booking ${is_extention_request == '1' ? 'extension' : ''} ${status === 'accept' ? 'approved' : 'rejected'} successfully`,
      booking_id: booking_id,
      car_id: booking.car_id,
      car_details: {
        vehicle_name: booking.Car.vehicle_name,
        vehicle_number: booking.Car.vehicle_number
      },
      status: status,
      cancelled_other_bookings: status === "accept" ? true : false
    };

    return successResponse(res, responseData, 200);

  } catch (error) {
    console.error('Error in approvedRejectBookingRequest:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Booking List *************/
async function getMyCarBookingList(req, res) {
  try {

    const status = req.query.status;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    if (!status) {
      return errorResponse(res, 'status are required.', 422);
    }

    // Build booking_status condition
    let bookingStatusCondition = status;
    if (status === 'outgoing') {
      bookingStatusCondition = { [Op.in]: ['outgoing', 'extension', 'pending_payment'] };
    }
    const { count, rows: bookings } = await CarBooking.findAndCountAll({
      where: {
        status: 'accept',
        booking_status: bookingStatusCondition
      },
      include: [
        {
          model: Car,
          required: true,
          where: {
            user_id: req.user.id,
            status: 'active'
          },
          include: [
            {
              model: CarImage,
              attributes: ['id', 'image'],
              where: { status: 'active' },
              required: false
            }
          ]
        },
        {
          model: User,
          attributes: ['id', 'name', 'email', 'phone_no', 'profileimage']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return successResponse(res, {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
      bookings

    }, 200);
  } catch (error) {
    console.error('Error fetching car booking:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Booking History List *************/
async function getMyCarBookedHistoryList(req, res) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { count, rows: bookings } = await CarBooking.findAndCountAll({
      where: {
        booking_status: 'completed'
      },
      include: [
        {
          model: Car,
          required: true,
          where: {
            user_id: req.user.id,
            status: 'active'
          },
          attributes: ['id', 'vehicle_name', 'vehicle_number', 'pricing'],
          include: [
            {
              model: CarImage,
              attributes: ['id', 'image'],
              where: { status: 'active' },
              required: false
            }
          ]
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return successResponse(res, {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
      bookings

    }, 200);
  } catch (error) {
    console.error('Error fetching car booking history:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/***************** Get Car Booking Details *****************/
async function getBookingDetails(req, res) {
  try {
    const booking_id = req.params.id;

    const booking = await CarBooking.findOne({
      where: { id: booking_id },
      include: [
        {
          model: Car,
          include: [
            // {
            //   model: User, // Car owner
            //   attributes: ['id', 'name', 'email', 'phone_no', 'profileimage', 'address']
            // },
            {
              model: CarImage,
              attributes: ['id', 'image']
            },
            {
              model: CarDocumentImage,
              attributes: ['id', 'image']
            }
          ]
        },
        {
          model: User, // Booking user
          attributes: ['id', 'name', 'email', 'phone_no', 'profileimage', 'address']
        },
        {
          model: CarBookingDocumentImage,
          attributes: ['id', 'image', 'status']
        }
      ]
    });

    if (!booking) {
      return errorResponse(res, 'Booking not found', 404);
    }

    const data = {
      message: 'Booking details fetched successfully',
      booking
    };

    return successResponse(res, data, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


/********************* Add Damage Penalty *****************************/
async function addDamagePenalty(req, res) {
  try {
    const user_id = req.user.id;
    const {
      user_to,
      car_booking_id,
      damage_review,
      public_ids
    } = req.body;

    // Validate required fields
    if (!car_booking_id) {
      return errorResponse(res, 'Car booking ID is required', 422);
    }

    if (!user_to) {
      return errorResponse(res, 'User to field is required', 422);
    }

    if (!damage_review) {
      return errorResponse(res, 'Damage review is required', 422);
    }

    // Validate that public_ids is provided and not empty
    if (!Array.isArray(public_ids) || public_ids.length === 0) {
      return errorResponse(res, 'Public Ids are required and must be a non-empty array', 422);
    }

    // Check if the booking exists and user has permission
    const booking = await CarBooking.findOne({
      where: { id: car_booking_id },
      include: [
        {
          model: Car,
          include: [
            {
              model: User,
              attributes: ['id', 'stripe_customer_id', 'stripe_account_id']
            }
          ]
        }
      ]
    });

    if (!booking) {
      return errorResponse(res, 'Booking not found', 404);
    }

    // Parse JSON string
    const calculatedPrice = JSON.parse(booking.calculated_price_json);
    // Access advanceRentalCharges
    const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
    const rentalCharges = calculatedPrice.rentalCharges;
    const securityDeposit = calculatedPrice.securityDeposit;
    // Example: totalPrice from advanceRentalCharges
    const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;
    const rentalChargesTotal = rentalCharges.find(item => item.key === "totalPrice")?.value;
    const securityDepositTotal = securityDeposit.find(item => item.key === "totalPrice")?.value;

    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

    // Check if the current user is the car owner (user_from should be car owner)
    if (booking.Car.user_id !== user_id) {
      return errorResponse(res, 'You can only add damage penalty for your own car bookings', 403);
    }

    // Check if booking is already completed
    if (booking.is_complete === '1') {
      return errorResponse(res, 'Cannot add damage penalty to an already completed booking', 422);
    }

    // Create the damage review
    const damageReview = await DamagedCarReview.create({
      user_from: user_id,
      user_to,
      car_booking_id,
      damage_review,
      status: 'active'
    });

    // Find matching unuploaded images
    const unuploadedImages = await UnuploadedImage.findAll({
      where: {
        public_id: public_ids,
        user_id: user_id
      }
    });

    if (unuploadedImages.length === 0) {
      return errorResponse(res, 'No matching unuploaded images found', 404);
    }

    const damageImages = unuploadedImages.map(img => ({
      damage_car_id: damageReview.id,
      image: img.image,
      public_id: img.public_id,
      status: 'active'
    }));

    // Save the images
    await DamagedCarImage.bulkCreate(damageImages);

    // Clean up temp images
    await UnuploadedImage.destroy({
      where: {
        public_id: public_ids,
        user_id: user_id
      }
    });

    // Update is_complete to '1' in CarBooking
    await CarBooking.update(
      { is_complete: '1' },
      { where: { id: car_booking_id } }
    );

    // Handle payment transfers if the car owner has a Stripe account
    const transferredPayments = [];

    // Handle advance rental payment intent
    if (booking.advance_rental_payment_intent_id && booking.Car.User.stripe_customer_id) {
      try {
        // Check if advance rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(booking.advance_rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const advanceCommissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(booking.advance_rental_payment_intent_id);
          await booking.update({ advance_rental_payment_status: captured.status });

          // Then transfer to car owner
          const transferAmount = captured.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'advance_rental_damage_penalty',
              payment_intent_id: booking.advance_rental_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'advance_rental_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: advanceTotal,
                commission_amount: advanceCommissionCalculation.commissionAmount,
                transfer_amount: advanceCommissionCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('advance_rental');
          console.log('Advance rental payment captured and transferred to car owner successfully');
        } else if (booking.advance_rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          const paymentIntent = await StripeService.getPaymentIntent(booking.advance_rental_payment_intent_id);
          const transferAmount = paymentIntent.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'advance_rental_damage_penalty',
              payment_intent_id: booking.advance_rental_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'advance_rental_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: advanceTotal,
                commission_amount: advanceCommissionCalculation.commissionAmount,
                transfer_amount: advanceCommissionCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('advance_rental');
          console.log('Advance rental payment transferred to car owner successfully');
        }
      } catch (error) {
        console.error('Error handling advance rental payment intent:', error);
      }
    }

    // Handle rental payment intent
    if (booking.rental_payment_intent_id && booking.Car.User.stripe_customer_id) {
      try {
        // Check if rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(booking.rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const rentalCommissionCalculation = StripeService.calculateCommission(rentalChargesTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(booking.rental_payment_intent_id);
          await booking.update({ rental_payment_status: captured.status });

          // Then transfer to car owner
          const transferAmount = captured.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'rental_damage_penalty',
              payment_intent_id: booking.rental_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'rental_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: rentalChargesTotal,
                commission_amount: rentalCommissionCalculation.commissionAmount,
                transfer_amount: rentalCommissionCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('rental');
          console.log('Rental payment captured and transferred to car owner successfully');
        } else if (booking.rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          const paymentIntent = await StripeService.getPaymentIntent(booking.rental_payment_intent_id);
          const transferAmount = paymentIntent.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'rental_damage_penalty',
              payment_intent_id: booking.rental_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'rental_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: rentalChargesTotal,
                commission_amount: rentalCommissionCalculation.commissionAmount,
                transfer_amount: rentalCommissionCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('rental');
          console.log('Rental payment transferred to car owner successfully');
        }
      } catch (error) {
        console.error('Error handling rental payment intent:', error);
      }
    }

    // Handle security payment intent
    if (booking.security_payment_intent_id && booking.Car.User.stripe_customer_id) {
      try {
        // Check if security payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(booking.security_payment_intent_id);

        const securityDepositCalculation = StripeService.calculateCommission(securityDepositTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(booking.security_payment_intent_id);
          await booking.update({ security_payment_status: captured.status });

          // Then transfer to car owner
          const transferAmount = captured.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'security_damage_penalty',
              payment_intent_id: booking.security_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'security_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: securityDepositTotal,
                commission_amount: securityDepositCalculation.commissionAmount,
                transfer_amount: securityDepositCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('security');
          console.log('Security payment captured and transferred to car owner successfully');
        } else if (booking.security_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          const paymentIntent = await StripeService.getPaymentIntent(booking.security_payment_intent_id);
          const transferAmount = paymentIntent.amount; // Amount in cents

          await StripeService.transferToCarOwner(
            transferAmount,
            // booking.Car.User.stripe_customer_id,
            booking.Car.User.stripe_account_id,
            {
              booking_id: booking.id.toString(),
              transfer_type: 'security_damage_penalty',
              payment_intent_id: booking.security_payment_intent_id
            },
            {
              userId: booking.Car.user_id,
              transfer_type: 'security_damage_penalty',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: securityDepositTotal,
                commission_amount: securityDepositCalculation.commissionAmount,
                transfer_amount: securityDepositCalculation.amountAfterCommission
              }
            }
          );

          transferredPayments.push('security');
          console.log('Security payment transferred to car owner successfully');
        }
      } catch (error) {
        console.error('Error handling security payment intent:', error);
      }
    }

    return successResponse(res, {
      message: 'Damage penalty created successfully',
      damageReview,
      transferred_payments: transferredPayments,
      booking_id: car_booking_id
    }, 201);

  } catch (error) {
    console.error('Error in addDamagePenalty:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/********************* Booking Trip Complete *****************************/
async function bookingTripComplete(req, res) {
  try {
    const user_id = req.user.id;
    const { car_booking_id } = req.body;

    // First, find the booking to check if it exists and get current data
    const booking = await CarBooking.findOne({
      where: { id: car_booking_id },
      include: [
        {
          model: Car,
          include: [
            {
              model: User,
              attributes: ['id', 'stripe_customer_id', 'stripe_account_id']
            }
          ]
        }
      ]
    });

    if (!booking) {
      return errorResponse(res, 'Booking not found', 404);
    }

    // Check if booking is already completed
    if (booking.is_complete == '1') {
      return errorResponse(res, 'Booking is already marked as complete', 422);
    }

    // // Check if user owns this booking
    // if (booking.user_id !== user_id) {
    //   return errorResponse(res, 'You can only complete your own bookings', 403);
    // }

    // Check if booking is in a valid state to be completed
    if (booking.status !== 'accept') {
      return errorResponse(res, 'Booking must be accept to be completed', 422);
    }


    // Update booking with transaction for data consistency
    const transaction = await CarBooking.sequelize.transaction();

    try {
      const [updatedCount] = await CarBooking.update(
        { is_complete: '1', is_refund: '1', booking_status: 'completed' },
        {
          where: { id: car_booking_id },
          transaction
        }
      );

      if (updatedCount === 0) {
        await transaction.rollback();
        return errorResponse(res, 'Failed to update booking', 422);
      }

      // Commit the transaction
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }

    const transferredPayments = [];
    const cancelledIntents = [];

    // Parse JSON string
    const calculatedPrice = JSON.parse(booking.calculated_price_json);
    // Access advanceRentalCharges
    const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
    const rentalCharges = calculatedPrice.rentalCharges;
    const securityDeposit = calculatedPrice.securityDeposit;
    // Example: totalPrice from advanceRentalCharges
    const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;
    const rentalChargesTotal = rentalCharges.find(item => item.key === "totalPrice")?.value;
    const securityDepositTotal = securityDeposit.find(item => item.key === "totalPrice")?.value;

    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%


    // Check if car owner has Stripe account
    if (!booking.Car.User.stripe_customer_id) {
      console.warn('Car owner does not have Stripe account for booking:', car_booking_id);
      return errorResponse(res, 'Car owner payment account not configured', 422);
    }

    // Handle advance rental payment intent - First capture, then transfer to car owner
    if (booking.advance_rental_payment_intent_id && booking.advance_rental_payment_status != 'succeeded' && booking.advance_rental_payment_status != 'canceled') {
      try {
        // Check if advance rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(booking.advance_rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const advanceCommissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(booking.advance_rental_payment_intent_id);
          await booking.update({ advance_rental_payment_status: captured.status });

          // Then transfer to car owner
          try {
            const transferAmount = captured.amount; // Amount in cents

            await StripeService.transferToCarOwner(
              transferAmount,
              // booking.Car.User.stripe_customer_id,
              booking.Car.User.stripe_account_id,
              {
                booking_id: booking.id.toString(),
                transfer_type: 'advance_rental_completion',
                payment_intent_id: booking.advance_rental_payment_intent_id
              },
              {
                userId: booking.Car.user_id,
                transfer_type: 'advance_rental_completion',
                booking_type: 'CarBooking',
                bookingId: booking.id,
                metadata: {
                  commission_percentage: commissionPercentage,
                  original_amount: advanceTotal,
                  commission_amount: advanceCommissionCalculation.commissionAmount,
                  transfer_amount: advanceCommissionCalculation.amountAfterCommission
                }
              }
            );

            transferredPayments.push('advance_rental');
            console.log('Advance rental payment captured and transferred to car owner successfully');
          } catch (transferError) {
            console.error('Error transferring advance rental payment to car owner:', transferError);
          }
        } else if (booking.advance_rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          try {
            const paymentIntent = await StripeService.getPaymentIntent(booking.advance_rental_payment_intent_id);
            const transferAmount = paymentIntent.amount; // Amount in cents

            await StripeService.transferToCarOwner(
              transferAmount,
              // booking.Car.User.stripe_customer_id,
              booking.Car.User.stripe_account_id,
              {
                booking_id: booking.id.toString(),
                transfer_type: 'advance_rental_completion',
                payment_intent_id: booking.advance_rental_payment_intent_id
              }, {
              userId: booking.Car.user_id,
              transfer_type: 'advance_rental_completion',
              booking_type: 'CarBooking',
              bookingId: booking.id,
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: advanceTotal,
                commission_amount: advanceCommissionCalculation.commissionAmount,
                transfer_amount: advanceCommissionCalculation.amountAfterCommission
              }
            }
            );

            transferredPayments.push('advance_rental');
            console.log('Advance rental payment transferred to car owner successfully');
          } catch (transferError) {
            console.error('Error transferring advance rental payment to car owner:', transferError);
          }
        }
      } catch (error) {
        console.error('Error handling advance rental payment intent:', error);
      }
    }

    // Handle rental payment intent
    if (booking.rental_payment_intent_id && booking.rental_payment_status != 'succeeded' && booking.rental_payment_status != 'canceled') {
      try {
        // Check if rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(booking.rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const rentalCommissionCalculation = StripeService.calculateCommission(rentalChargesTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(booking.rental_payment_intent_id);
          await booking.update({ rental_payment_status: captured.status });

          // Then transfer to car owner
          try {
            const transferAmount = captured.amount; // Amount in cents

            await StripeService.transferToCarOwner(
              transferAmount,
              // booking.Car.User.stripe_customer_id,
              booking.Car.User.stripe_account_id,
              {
                booking_id: booking.id.toString(),
                transfer_type: 'rental_completion',
                payment_intent_id: booking.rental_payment_intent_id
              },
              {
                userId: booking.Car.user_id,
                transfer_type: 'rental_completion',
                booking_type: 'CarBooking',
                bookingId: booking.id,
                metadata: {
                  commission_percentage: commissionPercentage,
                  original_amount: rentalChargesTotal,
                  commission_amount: rentalCommissionCalculation.commissionAmount,
                  transfer_amount: rentalCommissionCalculation.amountAfterCommission
                }
              }
            );

            transferredPayments.push('rental');
            console.log('Rental payment captured and transferred to car owner successfully');
          } catch (transferError) {
            console.error('Error transferring rental payment to car owner:', transferError);
          }
        } else if (booking.rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          try {
            const paymentIntent = await StripeService.getPaymentIntent(booking.rental_payment_intent_id);
            const transferAmount = paymentIntent.amount; // Amount in cents

            await StripeService.transferToCarOwner(
              transferAmount,
              // booking.Car.User.stripe_customer_id,
              booking.Car.User.stripe_account_id,
              {
                booking_id: booking.id.toString(),
                transfer_type: 'rental_completion',
                payment_intent_id: booking.rental_payment_intent_id
              },
              {
                userId: booking.Car.user_id,
                transfer_type: 'rental_completion',
                booking_type: 'CarBooking',
                bookingId: booking.id,
                metadata: {
                  commission_percentage: commissionPercentage,
                  original_amount: rentalChargesTotal,
                  commission_amount: rentalCommissionCalculation.commissionAmount,
                  transfer_amount: rentalCommissionCalculation.amountAfterCommission
                }
              }
            );

            transferredPayments.push('rental');
            console.log('Rental payment transferred to car owner successfully');
          } catch (transferError) {
            console.error('Error transferring rental payment to car owner:', transferError);
          }
        }
      } catch (error) {
        console.error('Error handling rental payment intent:', error);
      }
    }

    const dropTime = moment(booking.drop_datetime);
    const completeTime = moment(booking.complete_drop_datetime);
    const extension_drop_datetime = moment(booking.extension_drop_datetime);

    if (dropTime.isValid() && completeTime.isValid()) {
      const durationInMinutes = completeTime.diff(dropTime, 'minutes');

      let roundedHours = Math.floor(durationInMinutes / 60);
      let cancelSequrityPaymentIntent = false;
      const remainingMinutes = durationInMinutes % 60;

      if (remainingMinutes <= 30) {
        if (booking.security_payment_intent_id) {
          try {
            await StripeService.cancelPaymentIntent(booking.security_payment_intent_id);
            await booking.update({ security_payment_status: 'canceled' });
            cancelledIntents.push('security');
            cancelSequrityPaymentIntent = true;
          } catch (error) {
            console.error('Error canceling security payment intent:', error);
          }
        }
      }

      if (remainingMinutes >= 30) {

        if (extension_drop_datetime.isValid() && booking.extension_status == 'accepted') {
          if (booking.security_payment_intent_id) {
            try {
              await StripeService.cancelPaymentIntent(booking.security_payment_intent_id);
              await booking.update({ security_payment_status: 'canceled' });
              cancelledIntents.push('security');
              cancelSequrityPaymentIntent = true;

            } catch (error) {
              console.error('Error canceling security payment intent:', error);
            }
          }
        }

        roundedHours += 1;
      }

      // Check if car has pricing information
      if (!booking.Car.pricing) {
        console.warn('Car pricing not found for booking:', car_booking_id);
        return errorResponse(res, 'Car pricing information not available', 422);
      }

      // Only proceed with penalty calculation if security payment is not canceled
      if (booking.security_payment_intent_id && booking.security_payment_status !== 'canceled' && !cancelSequrityPaymentIntent) {
        const penaltyPercentagePrice = 30 / 100 * booking.Car.pricing;
        const calculatePenaltyPrice = (booking.Car.pricing * roundedHours) + penaltyPercentagePrice;
        // console.log('calculate penalty price:', calculatePenaltyPrice);
        // console.log('penalty percentage price:', penaltyPercentagePrice);

        // console.log(`Rounded Time Difference: ${roundedHours} hour(s)`);

        try {
          // Check if advance rental payment can be captured
          const eligibility = await StripeService.checkCaptureEligibility(booking.security_payment_intent_id);

          const securityDepositCalculation = StripeService.calculateCommission(securityDepositTotal, commissionPercentage);

          if (eligibility.canCapture) {
            // First capture the payment
            const captured = await StripeService.capturePenaltyPaymentIntent(booking.security_payment_intent_id, calculatePenaltyPrice);
            await booking.update({ security_payment_status: captured.status });

            // Then transfer to car owner
            try {
              const transferAmount = captured.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // booking.Car.User.stripe_customer_id,
                booking.Car.User.stripe_account_id,
                {
                  booking_id: booking.id.toString(),
                  transfer_type: 'security_damage_penalty',
                  payment_intent_id: booking.security_payment_intent_id
                },
                {
                  userId: booking.Car.user_id,
                  transfer_type: 'security_damage_penalty',
                  booking_type: 'CarBooking',
                  bookingId: booking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: securityDepositTotal,
                    commission_amount: securityDepositCalculation.commissionAmount,
                    transfer_amount: securityDepositCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('security');
              console.log('Security penalty payment captured and transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring security penalty payment to car owner:', transferError);
            }
          } else if (booking.security_payment_status === 'succeeded') {
            // Payment already captured, just transfer to car owner
            try {
              const paymentIntent = await StripeService.getPaymentIntent(booking.security_payment_intent_id);
              const transferAmount = paymentIntent.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // booking.Car.User.stripe_customer_id,
                booking.Car.User.stripe_account_id,
                {
                  booking_id: booking.id.toString(),
                  transfer_type: 'security_damage_penalty',
                  payment_intent_id: booking.security_payment_intent_id
                },
                {
                  userId: booking.Car.user_id,
                  transfer_type: 'security_damage_penalty',
                  booking_type: 'CarBooking',
                  bookingId: booking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: securityDepositTotal,
                    commission_amount: securityDepositCalculation.commissionAmount,
                    transfer_amount: securityDepositCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('security');
              console.log('Security penalty payment transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring security penalty payment to car owner:', transferError);
            }
          }
        } catch (error) {
          console.error('Error handling security payment intent:', error);
        }
      }
    } else {
      // Cancel security payment intent if exists
      if (booking.security_payment_intent_id) {
        try {
          await StripeService.cancelPaymentIntent(booking.security_payment_intent_id);
          await booking.update({ security_payment_status: 'canceled' });
          cancelledIntents.push('security');
        } catch (error) {
          console.error('Error canceling security payment intent:', error);
        }
      }
    }


    return successResponse(res, {
      message: 'Booking marked as complete and payments transferred to car owner',
      transferred_payments: transferredPayments,
      cancelled_payments: cancelledIntents,
      booking_id: car_booking_id
    }, 200);

  } catch (error) {
    console.error('Error in bookingTripComplete:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/***************** Cancel My Car Booking *****************/
async function cancelCarBooking(req, res) {
  try {
    const user_id = req.user?.id;
    const booking_id = req.params.id;
    const user_timezone = req.user?.timezone || 'UTC';

    if (!booking_id) {
      return errorResponse(res, 'Booking ID is required', 400);
    }

    const carBooking = await CarBooking.findOne({
      where: {
        id: booking_id,
      },
      include: [
        {
          model: Car,
          include: [
            {
              model: User,
              attributes: ['id', 'stripe_customer_id', 'stripe_account_id']
            }
          ]
        }
      ]
    });

    if (!carBooking) {
      return errorResponse(res, 'Booking not found or you are not authorized to cancel this booking', 404);
    }

    // Check if booking can be cancelled
    if (carBooking.booking_status === 'cancel') {
      return errorResponse(res, 'Booking is already cancelled', 422);
    }

    // Check if booking is completed
    if (carBooking.booking_status === 'completed') {
      return errorResponse(res, 'Cannot cancel a completed booking', 422);
    }

    // Check if booking is outgoing
    if (carBooking.booking_status == 'outgoing') {
      return errorResponse(res, 'Cannot cancel a Outgoing booking', 422);
    }

    // Check if booking is in a cancellable state
    const cancellableStatuses = ['pending', 'accept', 'active', 'upcoming'];
    if (!cancellableStatuses.includes(carBooking.booking_status)) {
      return errorResponse(res, `Booking cannot be cancelled in current status: ${carBooking.booking_status}`, 422);
    }

    // Additional check for active bookings - allow cancellation up to 2 hours after pickup time
    // if (carBooking.booking_status == 'outgoing') {
    //     // Get current time in the booking's timezone
    //     const bookingTimezone = carBooking.timezone || 'UTC';

    //     // Create timezone-aware dates using moment.js
    //     const currentTimeInTimezone = moment.tz(new Date(), bookingTimezone);
    //     const pickupTimeInTimezone = moment.tz(carBooking.pickup_datetime);
    //     const twoHoursAfterPickup = pickupTimeInTimezone.clone().add(12, 'hours');

    //     if (currentTimeInTimezone.isAfter(twoHoursAfterPickup)) {
    //         return errorResponse(res, 'Cannot cancel an active booking more than 2 hours after pickup time', 422);
    //     }
    // }
    if (carBooking.booking_status == 'upcoming') {

      // Get the booking timezone, default to UTC if not provided
      const bookingTimezone = carBooking.timezone || 'UTC';

      // Get the current time in the booking's timezone
      const currentTimeInTimezone = moment.tz(bookingTimezone);

      // Treat pickup_datetime as a naive local time (i.e., no timezone applied)
      const pickupTime = moment(carBooking.pickup_datetime); // no timezone used

      // Add 12 hours to the pickup time
      const twoHoursAfterPickup = pickupTime.clone().add(12, 'hours');

      // Compare using local time (pickup) vs timezone-aware current time
      if (currentTimeInTimezone.isAfter(twoHoursAfterPickup)) {
        return errorResponse(res, 'Cannot cancel an active booking more than 2 hours after pickup time', 422);
      }
    }

    const cancelledIntents = [];
    const transferredPayments = [];

    // Parse JSON string
    const calculatedPrice = JSON.parse(carBooking.calculated_price_json);
    // Access advanceRentalCharges
    const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
    const rentalCharges = calculatedPrice.rentalCharges;
    const securityDeposit = calculatedPrice.securityDeposit;
    // Example: totalPrice from advanceRentalCharges
    const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;

    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

    // Handle advance rental payment intent - First capture, then transfer to car owner
    if (carBooking.advance_rental_payment_intent_id) {
      try {
        // Check if advance rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(carBooking.advance_rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const advanceCommissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(carBooking.advance_rental_payment_intent_id);
          await carBooking.update({ advance_rental_payment_status: captured.status });

          // Then transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const transferAmount = captured.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'advance_rental_cancellation',
                  payment_intent_id: carBooking.advance_rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'advance_rental_cancellation',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: advanceTotal,
                    commission_amount: advanceCommissionCalculation.commissionAmount,
                    transfer_amount: advanceCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('advance_rental');
              console.log('Advance rental payment captured and transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring advance rental payment to car owner:', transferError);
            }
          }
        } else if (carBooking.advance_rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const paymentIntent = await StripeService.getPaymentIntent(carBooking.advance_rental_payment_intent_id);
              const transferAmount = paymentIntent.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'advance_rental_cancellation',
                  payment_intent_id: carBooking.advance_rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'advance_rental_cancellation',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: advanceTotal,
                    commission_amount: advanceCommissionCalculation.commissionAmount,
                    transfer_amount: advanceCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('advance_rental');
              console.log('Advance rental payment transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring advance rental payment to car owner:', transferError);
            }
          }
        } else {
          if (carBooking.status != 'accept') {
            // Payment not ready for capture, cancel it
            await StripeService.cancelPaymentIntent(carBooking.advance_rental_payment_intent_id);
            await carBooking.update({ advance_rental_payment_status: 'canceled' });
            cancelledIntents.push('advance_rental');
          }
        }
      } catch (error) {
        console.error('Error handling advance rental payment intent:', error);
      }
    }

    // Cancel rental payment intent if exists
    if (carBooking.rental_payment_intent_id) {
      try {
        await StripeService.cancelPaymentIntent(carBooking.rental_payment_intent_id);
        await carBooking.update({ rental_payment_status: 'canceled' });
        cancelledIntents.push('rental');
      } catch (error) {
        console.error('Error canceling rental payment intent:', error);
      }
    }

    // Cancel security payment intent if exists
    if (carBooking.security_payment_intent_id) {
      try {
        await StripeService.cancelPaymentIntent(carBooking.security_payment_intent_id);
        await carBooking.update({ security_payment_status: 'canceled' });
        cancelledIntents.push('security');
      } catch (error) {
        console.error('Error canceling security payment intent:', error);
      }
    }

    // Update booking status to cancelled
    await carBooking.update({
      booking_status: 'cancel',
      status: 'reject' // Keep for backward compatibility if needed
    });

    let title = 'Booking Cancelled';
    let body = `Your booking request has been cancelled for ${carBooking.Car.vehicle_name} (${carBooking.Car.vehicle_number}) `;
    let action = "booking_cancelled_by_owner";

    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: carBooking.user_id },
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
      booking_id: booking_id,
      car_id: carBooking.car_id,
      booking_user_id: carBooking.user_id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, carBooking.user_id);

    return successResponse(res, {
      message: 'Booking cancelled successfully',
      cancelled_payment_intents: cancelledIntents,
      transferred_payments: transferredPayments,
      details: {
        advance_rental_handled: cancelledIntents.includes('advance_rental') || transferredPayments.includes('advance_rental'),
        advance_rental_transferred: transferredPayments.includes('advance_rental'),
        advance_rental_cancelled: cancelledIntents.includes('advance_rental')
      }
    }, 200);

  } catch (error) {
    console.error('Error in cancelCarBooking:', error);

    // Handle specific Stripe errors
    if (error.type && error.type.startsWith('Stripe')) {
      return errorResponse(res, 'Payment processing error occurred', 422);
    }

    return errorResponse(res, 'Internal server error', 500);
  }
}

/***************** Booking Trip Start By Verify OTP *****************/
async function bookingTripStart(req, res) {
  try {
    const user_id = req.user?.id;
    const { otp, booking_id } = req.body;

    const carBooking = await CarBooking.findOne({
      where: {
        id: booking_id,
        otp: otp,
      },
      include: [
        {
          model: Car,
          include: [
            {
              model: User,
              attributes: ['id', 'stripe_customer_id', 'stripe_account_id']
            }
          ]
        }
      ]
    });

    if (!carBooking) {
      return errorResponse(res, 'Booking not found or invalid OTP', 422);
    }

    // Check if booking is already cancelled
    if (carBooking.booking_status === 'cancel') {
      return errorResponse(res, 'Booking is already cancelled', 422);
    }

    // Check if booking is already completed
    if (carBooking.booking_status === 'completed') {
      return errorResponse(res, 'Cannot start a completed booking', 422);
    }

    // Check if booking is already outgoing
    if (carBooking.booking_status === 'outgoing') {
      return errorResponse(res, 'Booking is already in progress', 422);
    }

    // Check if booking is accepted (only accepted bookings can be started)
    if (carBooking.status !== 'accept') {
      return errorResponse(res, 'Booking must be accepted before starting the trip', 422);
    }

    // Parse JSON string
    const calculatedPrice = JSON.parse(carBooking.calculated_price_json);
    // Access advanceRentalCharges
    const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
    const rentalCharges = calculatedPrice.rentalCharges;
    const securityDeposit = calculatedPrice.securityDeposit;
    // Example: totalPrice from advanceRentalCharges
    const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;
    const rentalChargesTotal = rentalCharges.find(item => item.key === "totalPrice")?.value;
    const securityDepositTotal = securityDeposit.find(item => item.key === "totalPrice")?.value;

    // Get commission percentage
    const commissionConfig = await CommissionPercentage.findOne();
    const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

    const transferredPayments = [];

    // Handle advance rental payment intent - Capture and transfer to car owner
    if (carBooking.advance_rental_payment_intent_id) {
      try {
        // Check if advance rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(carBooking.advance_rental_payment_intent_id);

        // Calculate commission from Advance charges total price
        const advanceCommissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(carBooking.advance_rental_payment_intent_id);
          await carBooking.update({ advance_rental_payment_status: captured.status });

          // Then transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const transferAmount = captured.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'advance_rental_trip_start',
                  payment_intent_id: carBooking.advance_rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'advance_rental_trip_start',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: advanceTotal,
                    commission_amount: advanceCommissionCalculation.commissionAmount,
                    transfer_amount: advanceCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('advance_rental');
              console.log('Advance rental payment captured and transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring advance rental payment to car owner:', transferError);
            }
          }
        } else if (carBooking.advance_rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const paymentIntent = await StripeService.getPaymentIntent(carBooking.advance_rental_payment_intent_id);
              const transferAmount = paymentIntent.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'advance_rental_trip_start',
                  payment_intent_id: carBooking.advance_rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'advance_rental_trip_start',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: advanceTotal,
                    commission_amount: advanceCommissionCalculation.commissionAmount,
                    transfer_amount: advanceCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('advance_rental');
              console.log('Advance rental payment transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring advance rental payment to car owner:', transferError);
            }
          }
        }
      } catch (error) {
        console.error('Error handling advance rental payment intent:', error);
      }
    }

    // Handle rental payment intent - Capture and transfer to car owner
    if (carBooking.rental_payment_intent_id) {
      try {
        // Check if rental payment can be captured
        const eligibility = await StripeService.checkCaptureEligibility(carBooking.rental_payment_intent_id);

        // Calculate commission from rental charges total price
        const rentalCommissionCalculation = StripeService.calculateCommission(rentalChargesTotal, commissionPercentage);

        if (eligibility.canCapture) {
          // First capture the payment
          const captured = await StripeService.capturePaymentIntent(carBooking.rental_payment_intent_id);
          await carBooking.update({ rental_payment_status: captured.status });

          // Then transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const transferAmount = captured.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'rental_trip_start',
                  payment_intent_id: carBooking.rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'rental_trip_start',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: rentalChargesTotal,
                    commission_amount: rentalCommissionCalculation.commissionAmount,
                    transfer_amount: rentalCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('rental');
              console.log('Rental payment captured and transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring rental payment to car owner:', transferError);
            }
          }
        } else if (carBooking.rental_payment_status === 'succeeded') {
          // Payment already captured, just transfer to car owner
          if (carBooking.Car.User.stripe_customer_id) {
            try {
              const paymentIntent = await StripeService.getPaymentIntent(carBooking.rental_payment_intent_id);
              const transferAmount = paymentIntent.amount; // Amount in cents

              await StripeService.transferToCarOwner(
                transferAmount,
                // carBooking.Car.User.stripe_customer_id,
                carBooking.Car.User.stripe_account_id,
                {
                  booking_id: carBooking.id.toString(),
                  transfer_type: 'rental_trip_start',
                  payment_intent_id: carBooking.rental_payment_intent_id
                },
                {
                  userId: carBooking.Car.user_id,
                  transfer_type: 'rental_trip_start',
                  booking_type: 'CarBooking',
                  bookingId: carBooking.id,
                  metadata: {
                    commission_percentage: commissionPercentage,
                    original_amount: rentalChargesTotal,
                    commission_amount: rentalCommissionCalculation.commissionAmount,
                    transfer_amount: rentalCommissionCalculation.amountAfterCommission
                  }
                }
              );

              transferredPayments.push('rental');
              console.log('Rental payment transferred to car owner successfully');
            } catch (transferError) {
              console.error('Error transferring rental payment to car owner:', transferError);
            }
          }
        }
      } catch (error) {
        console.error('Error handling rental payment intent:', error);
      }
    }

    // Update booking status to outgoing (trip started)
    await carBooking.update({
      booking_status: 'outgoing',
      otp: null,
    });

    return successResponse(res, {
      message: 'Car trip started successfully',
      booking_id: booking_id,
      transferred_payments: transferredPayments,
      details: {
        advance_rental_transferred: transferredPayments.includes('advance_rental'),
        rental_transferred: transferredPayments.includes('rental')
      }
    }, 200);

  } catch (error) {
    console.error('Error in bookingTripStart:', error);

    // Handle specific Stripe errors
    if (error.type && error.type.startsWith('Stripe')) {
      return errorResponse(res, 'Payment processing error occurred', 422);
    }

    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get My Earning Lists *************/
// async function getMyEarningList(req, res) {
//   try {
//     const user_id = req.user.id;
//     const user_timezone = req.user?.timezone || "UTC";
//     const { page = 1, limit = 10, month } = req.query;

//     const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

//     // Base condition
//     const whereCondition = {
//       user_id,
//       booking_type: "CarBooking",
//       status: { [Op.in]: ["paid", "pending"] },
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

//     // Fetch related CarBooking data
//     const bookingIds = stripeTransfer.rows.map((row) => row.booking_id);

//     const bookings = await CarBooking.findAll({
//       where: { id: bookingIds },
//       attributes: ["id","car_id","user_id","status","booking_status","createdAt"],
//       include: [
//         {
//           model: User,
//           attributes: ["id", "name", "profileimage", "address"],
//         },
//         {
//           model: Car,
//           attributes: ['id', 'vehicle_name', 'status'],
//           include: [
//             {
//               model: CarImage,
//               attributes: ['id', 'image', 'public_id', 'status']
//             }
//           ]
//         },
//       ],
//     });

//     // Map bookings by id
//     const bookingMap = {};
//     bookings.forEach((b) => {
//       bookingMap[b.id] = b;
//     });

//     // Group transfers by booking_id
//     const groupedResults = Object.values(
//       stripeTransfer.rows.reduce((acc, row) => {
//         const transfer = row.toJSON();
//         const bookingId = transfer.booking_id;

//         if (!acc[bookingId]) {
//           acc[bookingId] = {
//             booking_id: bookingId,
//             booking: bookingMap[bookingId] || null,
//             // transfers: [],
//             totalAmount: 0,
//             earning_date: transfer.created_at,
//           };
//         }

//         // acc[bookingId].transfers.push(transfer);
//         acc[bookingId].totalAmount += transfer.amount / 100;

//         /** Update earning_date if this transfer is newer*/
//         if (transfer.created_at > acc[bookingId].earning_date) {
//           acc[bookingId].earning_date = transfer.created_at;
//         }

//         return acc;
//       }, {})
//     );

//     // Calculate total earnings (in cents)
//     const totalEarningsCents = parseFloat((groupedResults.reduce(
//       (sum, item) => sum + item.totalAmount,
//       0
//     )).toFixed(2));
//     // const totalEarnings = totalEarningsCents / 100;
//     const totalEarnings = parseFloat((totalEarningsCents / 100).toFixed(2));

//     return res.status(200).json({
//       success: true,
//       data: groupedResults,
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
    const user_timezone = req.user?.timezone || "UTC";
    const { page = 1, limit = 10, month } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    // Base condition
    const whereCondition = {
      user_id,
      booking_type: "CarBooking",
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

    // Fetch related CarBooking data
    const bookingIds = earningHistory.rows.map((row) => row.booking_id);

    const bookings = await CarBooking.findAll({
      where: { id: bookingIds },
      attributes: ["id", "car_id", "user_id", "status", "booking_status", "createdAt"],
      include: [
        {
          model: User,
          attributes: ["id", "name", "profileimage", "address"],
        },
        {
          model: Car,
          attributes: ['id', 'vehicle_name', 'status'],
          include: [
            {
              model: CarImage,
              attributes: ['id', 'image', 'public_id', 'status']
            }
          ]
        },
      ],
    });

    // Map bookings by id
    const bookingMap = {};
    bookings.forEach((b) => {
      bookingMap[b.id] = b;
    });

    // Group transfers by booking_id
    const groupedResults = Object.values(
      earningHistory.rows.reduce((acc, row) => {
        const transfer = row.toJSON();
        const bookingId = transfer.booking_id;

        if (!acc[bookingId]) {
          acc[bookingId] = {
            booking_id: bookingId,
            booking: bookingMap[bookingId] || null,
            // transfers: [],
            totalAmount: 0,
            earning_date: transfer.created_at,
          };
        }

        // acc[bookingId].transfers.push(transfer);
        acc[bookingId].totalAmount += transfer.amount / 100;

        /** Update earning_date if this transfer is newer*/
        if (transfer.created_at > acc[bookingId].earning_date) {
          acc[bookingId].earning_date = transfer.created_at;
        }

        return acc;
      }, {})
    );

    // Calculate total earnings (in cents)
    const totalEarningsCents = parseFloat((groupedResults.reduce(
      (sum, item) => sum + item.totalAmount,
      0
    )).toFixed(2));
    // const totalEarnings = totalEarningsCents / 100;
    const totalEarnings = parseFloat((totalEarningsCents / 100).toFixed(2));

    return res.status(200).json({
      success: true,
      data: groupedResults,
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

/**************** Get My Earning Details by Booking ID *************/
// async function getEarningDetailsByBooking(req, res) {
//   try {
//     const user_id = req.user.id;
//     const { id } = req.params; // Booking ID

//     // Find all transfers for this booking and user
//     const transfers = await StripeTransfer.findAll({
//       where: {
//         booking_id: id,
//         user_id,
//         booking_type: "CarBooking",
//         status: { [Op.in]: ["paid", "pending"] },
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
//       order: [["id", "DESC"]],
//     });

//     if (!transfers.length) {
//       return res.status(404).json({
//         success: false,
//         message: "No transfers found for this booking",
//       });
//     }

//     // Fetch booking details
//     const booking = await CarBooking.findOne({
//       where: { id },
//       include: [
//         {
//           model: User,
//           attributes: ["id", "name", "profileimage", "address"],
//         },
//       ],
//     });

//     // Map transfers with converted amounts
//     const transfersWithAmount = transfers.map((t) => {
//       const transfer = t.toJSON();
//       transfer.amountCents = transfer.amount;
//       transfer.amount = parseFloat((transfer.amount / 100).toFixed(2));
//       return transfer;
//     });

//     // Calculate total earnings for this booking
//     const totalEarningsCents = transfersWithAmount.reduce(
//       (sum, t) => sum + t.amountCents,
//       0
//     );
//     const totalEarnings = parseFloat((totalEarningsCents / 100).toFixed(2));

//     return res.status(200).json({
//       success: true,
//       data: {
//         booking: booking ? booking.toJSON() : null,
//         transfers: transfersWithAmount,
//         totalEarningsCents,
//         totalEarnings,
//       },
//     });
//   } catch (error) {
//     console.error("Error fetching earning details by booking:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Internal server error",
//     });
//   }
// };
async function getEarningDetailsByBooking(req, res) {
  try {
    const user_id = req.user.id;
    const { id } = req.params; // Booking ID

    // Find all transfers for this booking and user
    const transfers = await EarningHistory.findAll({
      where: {
        booking_id: id,
        user_id,
        booking_type: "CarBooking",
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
      order: [["id", "DESC"]],
    });

    if (!transfers.length) {
      return res.status(404).json({
        success: false,
        message: "No transfers found for this booking",
      });
    }

    // Fetch booking details
    const booking = await CarBooking.findOne({
      where: { id },
      include: [
        {
          model: User,
          attributes: ["id", "name", "profileimage", "address"],
        },
      ],
    });

    // Map transfers with converted amounts
    const transfersWithAmount = transfers.map((t) => {
      const transfer = t.toJSON();
      transfer.amountCents = transfer.amount;
      transfer.amount = parseFloat((transfer.amount / 100).toFixed(2));
      return transfer;
    });

    // Calculate total earnings for this booking
    const totalEarningsCents = transfersWithAmount.reduce(
      (sum, t) => sum + t.amountCents,
      0
    );
    const totalEarnings = parseFloat((totalEarningsCents / 100).toFixed(2));

    return res.status(200).json({
      success: true,
      data: {
        booking: booking ? booking.toJSON() : null,
        transfers: transfersWithAmount,
        totalEarningsCents,
        totalEarnings,
      },
    });
  } catch (error) {
    console.error("Error fetching earning details by booking:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

async function getCarDetailsFromVIN(req, res) {
  try {
    const { vin_number } = req.params;




    // 3️⃣ Get Full Report
    const fullReportResponse = await axios.get(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin_number}?format=json`,
    );
    const report = fullReportResponse.data;

    // ✅ CHECK FOR VIN ERRORS HERE
    // NHTSA API returns Results[0].ErrorCode ("0" = clean, >0 = error)
    const vinResult = report?.Results?.[0];
    const errorCode = parseInt(vinResult?.ErrorCode || "0", 10);

    if (errorCode > 0) {
      return errorResponse(
        res,
        vinResult?.ErrorText || "Invalid VIN number",
        422
      );
    }

    // ✅ SUCCESS ONLY IF NO ERRORS
    return successResponse(
      res,
      {
        message: "Car details fetched successfully",
        vin: vin_number,
        report,
      },
      200
    );
  } catch (error) {
    console.error(error?.response?.data || error.message);

    return errorResponse(
      res,
      error?.response?.data?.message || "Internal server error",
      500
    );
  }
}

module.exports = {
  getAllCarTypes,
  uploadCarImage,
  deleteUploadedCarImage,
  addCarForRent,
  uploadCarDocument,
  editCarForRent,
  deleteCarForRent,
  getMyCarList,
  getCarDetails,
  getAllCarList,
  getCarBookingRequest,
  approvedRejectBookingRequest,
  getMyCarBookedHistoryList,
  getBookingDetails,
  addDamagePenalty,
  bookingTripComplete,
  cancelCarBooking,
  bookingTripStart,
  getMyCarBookingList,
  getMyEarningList,
  getEarningDetailsByBooking,
  getCarDetailsFromVIN,
};
