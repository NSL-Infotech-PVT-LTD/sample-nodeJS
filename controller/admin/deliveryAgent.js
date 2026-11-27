require("dotenv").config();
const firebaseService = require('../../config/services/firebaseService');

const {
  successResponse,
  errorResponse,
} = require("../../config/services/responseHandler");
const {
  DeviceToken,
  DeliveryAgent,
  DeliveryAgentVehicleImage,
  DeliveryAgentVehicleDocumentImage,
  CarType,
  User,
  DeliverySender,
} = require("../../models/");
const { Op, Sequelize } = require("sequelize");
const cloudinary = require("cloudinary").v2;

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const moment = require("moment-timezone");

/**************** Get All Agents (Paginated + Search) *************/


async function getAllAgents(req, res) {
  try {
    const { search, start, limit, sortField, sortOrder } = req.query;

    const whereClause = search
      ? {
        [Op.or]: [
          { vehicle_name: { [Op.iLike]: `%${search}%` } },
          { vehicle_number: { [Op.iLike]: `%${search}%` } },
          { govt_id_number: { [Op.iLike]: `%${search}%` } },
          { "$user.name$": { [Op.iLike]: `%${search}%` } },  // ✅ user name
          { "$user.email$": { [Op.iLike]: `%${search}%` } }, // ✅ user email
        ],
      }
      : {};

    // Count also needs the include so that `$user...$` works
    const totalCount = await DeliveryAgent.count({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: [],
        },
      ],
      distinct: true,
    });

    // ✅ Sorting: default to created_at DESC if not provided
    const order = [[sortField || "createdAt", (sortOrder || "DESC").toUpperCase()]];

    const agents = await DeliveryAgent.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email"],
        },
      ],
      order,
      offset: Number(start) || 0,
      limit: Number(limit) || 10,
    });

    return successResponse(res, { agents, totalCount }, 200);
  } catch (error) {
    console.error("Error in getAllAgents:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}
/**************** Get Agent Details with Deliveries *************/
async function getAgentDetails(
  req,
  res
) {
  try {
    const { id } = req.params;

    const agent = await DeliveryAgent.findOne({
      where: { id },
      include: [
        {
          model: CarType,
          as: "carType",
          attributes: ["id", "type", "image"],
        },
        {
          model: DeliveryAgentVehicleImage,
          as: "vehicleImages",
          attributes: ["id", "image", "public_id", "status"],
        },
        {
          model: DeliveryAgentVehicleDocumentImage,
          as: "vehicleDocumentImages",
          attributes: ["id", "image", "public_id", "status"],
        },
        { model: User, as: "user", paranoid: false, atributes: ["id", "name", "email"] },
        {
          model: DeliverySender, // ✅ FIXED (capital D)
          as: "deliveryRequests", // must match DeliveryAgent.hasMany
          attributes: [
            "id",
            "pickup_from_address",
            "deliver_to_address",
            "status",
            "offer_fare_amount",
            "created_at",
            "updated_at",
          ],
          include: [
            {
              model: User,
              as: "sender", // must match DeliverySender.belongsTo(User, { as: 'sender' })
              paranoid: false,
              attributes: ["id", "name", "address"],
            },
          ],
        },
      ],
    });

    if (!agent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    return successResponse(res, agent, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Delete Agent *************/
async function deleteAgent(req, res) {
  try {
    const agent_id = req.params.id;

    const agent = await DeliveryAgent.findOne({ where: { id: agent_id } });
    if (!agent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    const [vehicleImages, documentImages] = await Promise.all([
      DeliveryAgentVehicleImage.findAll({
        where: { delivery_agent_id: agent_id },
      }),
      DeliveryAgentVehicleDocumentImage.findAll({
        where: { delivery_agent_id: agent_id },
      }),
    ]);

    const cloudinaryDeletions = [
      ...vehicleImages.map((img) => img.public_id).filter(Boolean),
      ...documentImages.map((img) => img.public_id).filter(Boolean),
    ];

    for (const publicId of cloudinaryDeletions) {
      await cloudinary.uploader.destroy(publicId);
    }

    await Promise.all([
      DeliveryAgentVehicleImage.destroy({
        where: { delivery_agent_id: agent_id },
      }),
      DeliveryAgentVehicleDocumentImage.destroy({
        where: { delivery_agent_id: agent_id },
      }),
      DeliveryAgent.destroy({ where: { id: agent_id } }),
    ]);

    return successResponse(
      res,
      { message: "Delivery Agent and associated images deleted successfully" },
      200
    );
  } catch (error) {
    console.error("Error deleting delivery agent:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Change Agent Status *************/
async function agentStatusChange(req, res) {
  try {
    const user_timezone = req.user?.timezone || 'UTC';

    const { id, status } = req.body;

    const validStatuses = ["active", "inactive"];
    if (!validStatuses.includes(status)) {
      return errorResponse(res, "Invalid status value", 400);
    }

    const agent = await DeliveryAgent.findOne({ where: { id } });
    if (!agent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    agent.status = status;
    await agent.save();

    let title = 'New Road Partner Request';
    let body = `Your Road Partner ${agent.vehicle_name} (${agent.vehicle_number}) now ${status} for delivery service.`;
    let action = "admin_inactive_road_partner";
    if (status == "active") {
      action = "admin_active_road_partner";
    }
    const deviceTokens = await DeviceToken.findAll({
      where: { user_id: agent.user_id },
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
      delivery_agent_id: id,
      // timestamp: new Date().toISOString(),
      timestamp: moment().tz(user_timezone).format(),
      action: action
    };

    const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, agent.user_id);

    return successResponse(
      res,
      `Delivery Agent status updated to ${status} successfully`
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Agent Delivery History *************/

async function getAgentDeliveryHistory(req, res) {
  try {
    const { id } = req.params; // userId
    let { search = "", start, limit = 10, sortField, sortOrder } = req.query;

    if (!id) return errorResponse(res, "User ID is required", 400);

    const offset = Number(start) || 0;
    const limitNum = Number(limit);

    // Find agent first (but return only ID, not full details)
    const agent = await DeliveryAgent.findOne({
      where: { user_id: id },
      attributes: ["id"],
    });
    if (!agent) return errorResponse(res, "No delivery agent found for this user", 404);

    // Search condition
    const whereClause = { assigned_agent_id: agent.id };
    if (search.trim()) {
      whereClause[Op.or] = [
        { pickup_from_address: { [Op.iLike]: `%${search}%` } },
        { deliver_to_address: { [Op.iLike]: `%${search}%` } },
        { status: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Sorting
    const validSortFields = ["created_at", "status", "pickup_from_address"];
    const field = validSortFields.includes(sortField) ? sortField : "created_at";
    const order = [[field, (sortOrder || "DESC").toUpperCase()]];

    // Deliveries + pagination
    const deliveries = await DeliverySender.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "sender",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no"],
        },
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: ["id", "vehicle_name", "vehicle_number"],
          include: [{ model: User, as: "user", paranoid: false, attributes: ["id", "name", "email"] }],
        },
      ],
      order,
      offset,
      limit: limitNum,
      distinct: true,
    });

    // Aggregated summary
    const counts = await DeliverySender.findAll({
      where: { assigned_agent_id: agent.id },
      attributes: [
        [Sequelize.fn("COUNT", Sequelize.col("id")), "totalDeliveries"],
        [Sequelize.fn("SUM", Sequelize.literal(`CASE WHEN status='completed' THEN 1 ELSE 0 END`)), "completedDeliveries"],
        [Sequelize.fn("SUM", Sequelize.literal(`CASE WHEN status='ongoing' THEN 1 ELSE 0 END`)), "ongoingDeliveries"],
      ],
      raw: true,
    });

    return successResponse(res, {
      deliveries: deliveries.rows,
      totalCount: deliveries.count,
      currentPage: Math.floor(offset / limitNum) + 1,
      totalPages: Math.ceil(deliveries.count / limitNum),
      summary: counts[0],
    });
  } catch (error) {
    console.error("Error in getAgentDeliveryHistory:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}



/**************** Get Agent Details by user  *************/
async function getAgentDetailsByUser(req, res) {
  try {
    const { id } = req.params; // userId
    if (!id) return errorResponse(res, "User ID is required", 400);

    const agent = await DeliveryAgent.findOne({
      where: { user_id: id },
      include: [
        { model: User, as: "user", paranoid: false, attributes: ["id", "name", "email", "phone_no"] },
        {
          model: DeliveryAgentVehicleImage,
          as: "vehicleImages",
          attributes: ["id", "image", "public_id", "status"],
        },
        {
          model: DeliveryAgentVehicleDocumentImage,
          as: "vehicleDocumentImages",
          attributes: ["id", "image", "public_id", "status"],
        },
      ],
    });

    if (!agent) return errorResponse(res, "No delivery agent found for this user", 404);

    return successResponse(res, { agent });
  } catch (error) {
    console.error("Error in getAgentDetails:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  getAllAgents,
  getAgentDetails,
  deleteAgent,
  agentStatusChange,
  getAgentDeliveryHistory,
  getAgentDetailsByUser,
};