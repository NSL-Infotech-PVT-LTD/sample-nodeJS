require('dotenv').config();

const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Admin, User, Car, CarBooking, CarBookingDocumentImage, CarType, CarImage, CarDocumentImage } = require('../../models');
const { Op } = require('sequelize');

const cloudinary = require("cloudinary").v2;
// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**************** Get Overall Car Bookings *****************/
async function getOverallCarBookings(req, res) {
  try {
    const { search, start, limit, sortField, sortOrder } = req.query;

    const limitNum = Number(limit) || 10;
    const offset = Number(start) || 0;

    // Default sorting
    const orderField = sortField || 'createdAt';
    const orderDirection = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Build where clause for search
    let whereClause = {};
    if (search) {
      whereClause = {
        [Op.or]: [
          { '$User.name$': { [Op.iLike]: `%${search}%` } },
          { '$User.email$': { [Op.iLike]: `%${search}%` } },
          { '$Car.vehicle_name$': { [Op.iLike]: `%${search}%` } },
          { '$Car.description$': { [Op.iLike]: `%${search}%` } },
          { '$Car.vehicle_number$': { [Op.iLike]: `%${search}%` } },
          { '$Car.license_plate_no$': { [Op.iLike]: `%${search}%` } },
        ],
      };
    }

    // Total count
    const totalCount = await CarBooking.count({
      where: whereClause,
      include: [
        { model: Car, attributes: [] },
        { model: User,paranoid: false, attributes: [] },
      ],
      distinct: true,
    });

    // Paginated bookings with dynamic sort
    const carBookings = await CarBooking.findAll({
      where: whereClause,
      include: [
        {
          model: Car,
          attributes: [
            'id',
            'user_id',
            'vehicle_name',
            'description',
            'vehicle_number',
            'license_plate_no',
            'status',
            'pricing',
            'pickup_address',
            'transmission_type',
            'fuel_type',
            'seating_capacity',
            'mileage',
          ],
          include: [
            { model: CarType, attributes: ['id', 'type', 'image'] },
            {
              model: User, // Car Owner
              paranoid: false,
              attributes: ['id', 'name', 'email', 'profileimage', 'phone_no'],
            },
          ],
        },
        {
          model: User, // Booking user
          paranoid: false,
          attributes: ['id', 'name', 'email', 'profileimage', 'phone_no'],
        },
      ],
      order: [[orderField, orderDirection]], // ✅ dynamic sort
      offset,
      limit: limitNum,
    });

    return successResponse(res, { carBookings, totalCount }, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


/**************** All Car Booking List by Car ID *************/
async function getAllCarBooking(req, res) {
  try {
    const { search, start, limit } = req.query;
    const { id } = req.params;

    let whereClause = {};

    // Filter by car_id if provided
    if (id) {
      whereClause.car_id = id;
    }

    if (search) {
      whereClause = {
        ...whereClause,
        [Op.or]: [
          { '$User.name$': { [Op.iLike]: `%${search}%` } },
          { '$User.email$': { [Op.iLike]: `%${search}%` } },
          { '$Car.vehicle_name$': { [Op.iLike]: `%${search}%` } },
          { '$Car.description$': { [Op.iLike]: `%${search}%` } },
          { '$Car.vehicle_number$': { [Op.iLike]: `%${search}%` } },
          { '$Car.license_plate_no$': { [Op.iLike]: `%${search}%` } }
        ]
      };
    }

    const totalCount = await CarBooking.count({
      where: whereClause,
      include: [
        { model: Car, attributes: [] },
        { model: User,paranoid: false, attributes: [] }
      ],
      distinct: true,
    });

    const carBookings = await CarBooking.findAll({
      where: whereClause,
      include: [
        {
          model: Car,
          attributes: ['id', 'vehicle_name', 'description', 'vehicle_number', 'license_plate_no', 'pricing', 'status'],
          include: [
            {
              model: User, // 👈 Car Owner
              paranoid: false,
              attributes: ['id', 'name', 'email', 'profileimage', 'phone_no']
            }
          ]
        },
        {
          model: User, // 👈 Booking user
          paranoid: false,
          attributes: ['id','name','email','profileimage', 'phone_no']
        }
      ],
      order: [['createdAt', 'DESC']],
      offset: Number(start) || 0,
      limit: Number(limit) || 10,
    });

    return successResponse(res, { carBookings, totalCount }, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get Car Booking Details *************/
async function getCarBookingDetails(req, res) {
  try {
    const { id } = req.params;

    const carBooking = await CarBooking.findOne({
      where: { id },
      include: [
        {
          model: Car,
          attributes: [
            'id',
            'vehicle_name',
            'description',
            'vehicle_number',
            'license_plate_no',
            'pricing',
            'status',
            'pickup_address',
            'transmission_type',
            'fuel_type',
            'seating_capacity',
            'mileage'
          ],
          include: [
            { model: CarType, attributes: ['id', 'type', 'image'] },
            { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
            { model: CarDocumentImage, attributes: ['id', 'image', 'public_id'] },
            {
              model: User, // 👈 Car Owner
              paranoid: false,
              attributes: ['id', 'name', 'email', 'profileimage', 'phone_no']
            }
          ]
        },
        {
          model: User, // 👈 Booking user
          paranoid: false,
          attributes: ['id','name','email','profileimage', 'phone_no']
        },
        {
          model: CarBookingDocumentImage,
          attributes: ['id', 'image', 'public_id', 'status']
        }
      ]
    });

    if (!carBooking) {
      return errorResponse(res, 'Car booking not found', 404);
    }

    return successResponse(res, carBooking, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Get All Car Bookings by User *************/
async function getAllCarBookingByUser(req, res) {
  try {
    const { search, start, limit, sortField, sortOrder } = req.query;
    const { id } = req.params;

    let whereClause = {};

    if (id) {
      whereClause.user_id = id;
    }

    if (search) {
      whereClause = {
        ...whereClause,
        [Op.or]: [
          { '$Car.vehicle_name$': { [Op.iLike]: `%${search}%` } },
          { '$Car.description$': { [Op.iLike]: `%${search}%` } },
          { '$Car.vehicle_number$': { [Op.iLike]: `%${search}%` } },
          { '$Car.license_plate_no$': { [Op.iLike]: `%${search}%` } }
        ],
      };
    }

    const offset = Number(start) || 0;
    const limitNum = Number(limit) || 10;

    const totalCount = await CarBooking.count({
      where: whereClause,
      include: [
        { model: Car, attributes: [] },
        { model: User,paranoid: false, attributes: [] }
      ],
      distinct: true,
    });

    const carBookings = await CarBooking.findAll({
      where: whereClause,
      include: [
        {
          model: Car,
          attributes: ['id', 'vehicle_name', 'description', 'vehicle_number', 'license_plate_no', 'pricing', 'status'],
          include: [
            {
              model: User, // 👈 Car Owner
              paranoid: false,
              attributes: ['id', 'name', 'email', 'profileimage', 'phone_no']
            }
          ]
        },
        {
          model: User, // 👈 Booking user
          paranoid: false,
          attributes: ['id','name','email','profileimage', 'phone_no']
        }
      ],
      order: [[sortField ? String(sortField) : 'createdAt', sortOrder === 'asc' ? 'ASC' : 'DESC']],
      offset,
      limit: limitNum,
    });

    return successResponse(res, { carBookings, totalCount }, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


module.exports = {
  getAllCarBooking,
  getCarBookingDetails,
  getAllCarBookingByUser,
  getOverallCarBookings
};