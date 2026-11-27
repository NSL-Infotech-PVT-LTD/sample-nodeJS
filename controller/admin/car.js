require('dotenv').config();
const firebaseService = require('../../config/services/firebaseService');

const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { DeviceToken,Admin, User, Car, CarType, CarImage, CarDocumentImage } = require('../../models');
const { Op } = require('sequelize');
const moment = require("moment-timezone");

const cloudinary = require("cloudinary").v2;
// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**************** All Car  List *************/
async function getAllCars(req, res) {
  try {
    const { search, start, limit, sortField, sortOrder } = req.query;

    // Build where clause for search with OR condition
    const whereClause = search
      ? {
          [Op.or]: [
            { vehicle_name: { [Op.iLike]: `%${search}%` } },
            { description: { [Op.iLike]: `%${search}%` } },
            { "$User.name$": { [Op.iLike]: `%${search}%` } },   // ✅ user name
            { "$User.email$": { [Op.iLike]: `%${search}%` } },  // ✅ user email
          ],
        }
      : {};

    // Determine sorting
    const sortColumn = sortField || "createdAt"; // default to created_at
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC";

    // Get total count of filtered cars
    const totalCount = await Car.count({
      where: whereClause,
      include: [
        {
          model: User,
          paranoid: false,
          attributes: [], // not needed for count
        },
      ],
      distinct: true,
    });

    // Get paginated, filtered cars
    const cars = await Car.findAll({
      where: whereClause,
      attributes: [
        "id",
        "vehicle_name",
        "description",
        "model_year",
        "pricing",
        "status",
        ["createdAt", "createdAt"], // alias for frontend
      ],
      include: [
        {
          model: User,
          paranoid: false,
          attributes: ["id", "name", "email"],
        },
      ],
      order: [[sortColumn, orderDirection]],
      offset: Number(start) || 0,
      limit: Number(limit) || 10,
    });

    return successResponse(
      res,
      {
        cars,
        totalCount,
      },
      200
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** All Car List By User *************/
async function getAllCarsByUser(req, res) {
  try {
    const { id } = req.params;
    const {
      start = 0,
      limit = 10,
      search,
      sortField = "createdAt",
      sortOrder = "DESC",
    } = req.query;

    // Build where clause
    const whereClause = {
      user_id: id,
      ...(search
        ? {
            [Op.or]: [
              { vehicle_name: { [Op.iLike]: `%${search}%` } },
            ],
          }
        : {}),
    };

    // Ensure safe sort field & direction
    const allowedFields = ["createdAt", "vehicle_name", "status", "model_year"];
    const orderField = allowedFields.includes(sortField) ? sortField : "createdAt";
    const orderDirection = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

    // Fetch total count for pagination
    const totalCount = await Car.count({
      where: whereClause,
      include: search
        ? [
            {
              model: CarType,
              attributes: ["id", "type", "image"],
              where: { type: { [Op.iLike]: `%${search}%` } },
              required: false,
            },
          ]
        : [],
    });

    // Fetch paginated + sorted cars
    const cars = await Car.findAll({
      where: whereClause,
      include: [{ model: CarType, attributes: ["id", "type", "image"] }],
      order: [[orderField, orderDirection]],
      offset: Number(start),
      limit: Number(limit),
    });

    return successResponse(
      res,
      {
        cars,
        totalCount,
      },
      200
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Car all detials *************/
async function getCarDetails(req, res) {
    try {
        const { id } = req.params;

        const car = await Car.findOne({
            where: { id },
            include: [
                { model: CarType, attributes: ['id', 'type'] },
                { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
                { model: CarDocumentImage, attributes: ['id', 'image'] }, // Optional
                {model: User,paranoid: false, atributes: ['id','name','email']}
            ],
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

/**************** Delete Car detials *************/
async function deleteCar(req, res) {
    try {
        const car_id = req.params.id;

        // Find the car
        const car = await Car.findOne({ where: { id: car_id } });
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

/**************** Car Status Changed Approved/Reject *************/
async function carStatusChange(req, res) {
    try {
        const user_timezone = req.user?.timezone || 'UTC';
      
        const { id, status } = req.body;

        // Validate status value
        const validStatuses = ["active", "inactive"];
        if (!validStatuses.includes(status)) {
            return errorResponse(res, "Invalid status value", 400);
        }

        // Find the car by ID
        const car = await Car.findOne({ where: { id }, include: ['User'] });

        if (!car) {
            return errorResponse(res, "Car not found", 404);
        }

        // Update car status
        car.status = status;
        await car.save();

        let title = 'New Car Request';
        let body = `Your car ${car.vehicle_name} (${car.vehicle_number}) now ${status} for rental service.`;
        let action = "admin_inactive_car_request";
        
        // If car is activated and user's wants_to_list_car is '0', update it to '1'
        if (status === "active") {
          action = "admin_active_car_request";
          const user = await User.findOne({ where: { id: car.user_id } });

          if (user && user.wants_to_list_car === '0') {
              user.wants_to_list_car = '1';
              await user.save();
          }
        }
        
        
        const deviceTokens = await DeviceToken.findAll({
          where: { user_id: car.user_id },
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
            car_id: id,
            // timestamp: new Date().toISOString(),
            timestamp: moment().tz(user_timezone).format(),
            action: action
        };
    
        const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, car.user_id);

        return successResponse(res, `Car status updated to ${status} successfully`);
    } catch (error) {
        console.error(error);
        return errorResponse(res, "Internal server error", 500);
    }
}


module.exports = {
    getAllCars,
    getAllCarsByUser,
    deleteCar,
    getCarDetails,
    carStatusChange,
};