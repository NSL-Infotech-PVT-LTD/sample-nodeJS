require('dotenv').config();
const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Admin,User,CarType} = require('../../models');
const { Op } = require('sequelize');

const cloudinary = require("cloudinary").v2;
// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});
/**************** All Car Type List *************/

async function getAllCarTypes(req, res) {
  try {
    const {
      start ,
      limit,
      sortField = "createdAt",
      sortOrder = "DESC",
      search = "",
    } = req.query;

    const offset = Number(start) || 0;
    const limitNum = Number(limit) || 10;
    const orderField = sortField;
    const orderDirection = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

    // ✅ Build search condition
    let whereClause = {};
    if (search) {
      whereClause = {
        [Op.or]: [
          { type: { [Op.iLike]: `%${search}%` } },   // search in car type name
        ],
      };
    }

    // ✅ Total count with search
    const totalCount = await CarType.count({
      where: whereClause,
    });

    // ✅ Fetch with pagination + sorting + search
    const carTypes = await CarType.findAll({
      where: whereClause,
      order: [[orderField, orderDirection]],
      offset,
      limit: limitNum,
    });

    return successResponse(res, { carTypes, totalCount }, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}



async function createCarType(req, res) {
  try {
    const { type, package_weight, is_for_delivery } = req.body;

    // Validate required fields
    if (!type || !req.file) {
      return errorResponse(res, 'Both type and image are required', 422);
    }

    // If is_for_delivery is 1, package_weight is required
    if (is_for_delivery == '1' && !package_weight) {
      return errorResponse(res, 'package weight is required when is_for_delivery is 1', 422);
    }

    // Upload image to Cloudinary
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: 'car_types' }, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }).end(req.file.buffer);
    });

    const image = result.secure_url;

    // Create CarType entry
    const carType = await CarType.create({
      type,
      image,
      status: 'active',
      package_weight: package_weight || null,
      is_for_delivery: is_for_delivery == '1' ? '1' : '0',
    });

    return successResponse(res, carType, 201);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

async function editCarType(req, res) {
    try {
        const { id } = req.params;
        const { type,package_weight } = req.body;

        // Find the car type
        const carType = await CarType.findOne({ where: { id } });
        if (!carType) {
            return errorResponse(res, 'Car type not found', 404);
        }

        let image = carType.image;

        // If new image provided, upload it
        if (req.file) {
            const result = await new Promise((resolve, reject) => {
                cloudinary.uploader.upload_stream({ folder: 'car_types' }, (error, result) => {
                    if (error) return reject(error);
                    resolve(result);
                }).end(req.file.buffer);
            });

            image = result.secure_url;
        }

        // Update fields
        await carType.update({
            ...(type && { type }),
            ...(package_weight && { package_weight }),
            ...(image && { image }),
        });

        return successResponse(res, carType, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

async function deleteCarType(req, res) {
    try {
        const { id } = req.params;

        const carType = await CarType.findOne({ where: { id } });
        if (!carType) {
            return errorResponse(res, 'Car type not found', 404);
        }

        await carType.destroy();

        return successResponse(res, { message: 'Car type deleted successfully' }, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

async function getCarTypeDetials(req, res) {
    try {
        const { id } = req.params;

        const carType = await CarType.findOne({ where: { id } });
        if (!carType) {
            return errorResponse(res, 'Car type not found', 404);
        }

        return successResponse(res, carType, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

// Status Change for CarType
async function changeCarTypeStatus(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body; // expected values: 'active', 'inactive'

        // Check if status value is provided and valid
        if (!status || !['active', 'inactive'].includes(status)) {
            return errorResponse(res, 'Invalid or missing status value', 422);
        }

        // Find the car type
        const carType = await CarType.findOne({ where: { id } });
        if (!carType) {
            return errorResponse(res, 'Car type not found', 404);
        }

        // Update status
        await carType.update({ status });

        return successResponse(res, { message: `Car type status updated to ${status}` }, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

async function updateDeliveryStatus(req, res) {
  try {
    const { car_type_id,is_for_delivery, package_weight } = req.body;

    // Check if record exists
    const carType = await CarType.findByPk(car_type_id);
    if (!carType) {
      return errorResponse(res, 'CarType not found', 404);
    }

    // If setting to 1, require package_weight
    if (is_for_delivery == '1') {
      if (!package_weight) {
        return errorResponse(res, 'package weight is required when is_for_delivery is 1', 422);
      }
      carType.package_weight = package_weight;
      carType.is_for_delivery = '1';
    } else {
      // Just update is_for_delivery to 0
      carType.is_for_delivery = '0';
    }

    await carType.save();

    return successResponse(res, {message:"Delivery Status Change Successfully"}, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


async function updateRentalStatus(req, res) {
  try {
    const { car_type_id, is_for_rental } = req.body;

    const carType = await CarType.findByPk(car_type_id);
    if (!carType) {
      return errorResponse(res, 'CarType not found', 404);
    }

    if (!['0', '1'].includes(is_for_rental)) {
      return errorResponse(res, 'Invalid rental status value. Must be "0" or "1"', 422);
    }

    carType.is_for_rental = is_for_rental;
    await carType.save();

    return successResponse(res, { message: "Rental Status Changed Successfully" }, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}



module.exports = {
    getAllCarTypes,
    createCarType,
    editCarType,
    deleteCarType,
    getCarTypeDetials,
    changeCarTypeStatus,
    updateDeliveryStatus,
    updateRentalStatus
};