const { Op, Sequelize } = require("sequelize");
const firebaseService = require('../../config/services/firebaseService');
const moment = require("moment-timezone");

const {
  DeviceToken,
  DeliveryAgentByAir,
  DeliveryAgentMultipleFlights,
  DeliveryAgentFlightTickets,
  User,
} = require("../../models");
const {
  successResponse,
  errorResponse,
} = require("../../config/services/responseHandler");

/**************** Get All Delivery Agents By Air (Admin) *****************/
async function getAllDeliveryAgentsByAir(req, res) {
  try {
    const { search, start, limit, sortField, sortOrder } = req.query;

    // Build where condition for search
    const whereCondition = {};
    const include = [
      {
        model: User,
        as: "user",
        paranoid: false,
        attributes: ["id", "name", "email", "phone_no"],
      },
      {
        model: DeliveryAgentMultipleFlights,
        as: "multipleFlights",
        attributes: [
          "id",
          "departure_from",
          "departure_date",
          "departure_time",
          "arrival_at",
          "arrival_date",
          "arrival_time",
          "airline_name",
          "flight_number",
          "booking_reference",
          "status",
        ],
      },
      {
        model: DeliveryAgentFlightTickets,
        as: "flightTickets",
        attributes: ["id", "image", "public_id", "status"],
      },
    ];

    if (search) {
      const { literal } = require("sequelize");
      whereCondition[Op.or] = [
        { departure_from: { [Op.iLike]: `%${search}%` } },
        { arrival_at: { [Op.iLike]: `%${search}%` } },
        literal(`"user"."name" ILIKE '%${search}%'`),
        literal(`"user"."email" ILIKE '%${search}%'`),
      ];
      include[0] = {
        ...include[0],
        required: true,
      };
    }

    // Count for pagination
    const totalCount = await DeliveryAgentByAir.count({
      where: whereCondition,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          required: !!search,
          attributes: [],
        },
      ],
      distinct: true,
    });

    // ✅ Sort field + order (with safe defaults)
    let order = [["created_at", "DESC"]];
    if (sortField && sortOrder) {
      order = [[sortField, sortOrder.toUpperCase()]]; // ASC or DESC
    }

    const agents = await DeliveryAgentByAir.findAll({
      where: whereCondition,
      include,
      offset: Number(start) || 0,
      limit: Number(limit) || 10,
      order,
    });

    return successResponse(res, { agents, totalCount }, 200);
  } catch (error) {
    console.error("Error fetching agents:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Single Delivery Agent By Air (Admin) *****************/
async function getDeliveryAgentByAirDetails(req, res) {
  try {
    const { id } = req.params;

    const deliveryAgent = await DeliveryAgentByAir.findOne({
      where: { id },
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no"],
        },
        {
          model: DeliveryAgentMultipleFlights,
          as: "multipleFlights",
          attributes: [
            "id",
            "departure_from",
            "departure_date",
            "departure_time",
            "arrival_at",
            "arrival_date",
            "arrival_time",
            "airline_name",
            "flight_number",
            "booking_reference",
            "status",
          ],
        },
        {
          model: DeliveryAgentFlightTickets,
          as: "flightTickets",
          attributes: ["id", "image", "public_id", "status"],
        },
      ],
    });

    if (!deliveryAgent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    return successResponse(res, deliveryAgent, 200);
  } catch (error) {
    console.error("Error fetching Delivery Agent By Air:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Delete Delivery Agent By Air (Admin) *****************/
async function deleteDeliveryAgentByAir(req, res) {
  try {
    const { id } = req.params;

    const deliveryAgent = await DeliveryAgentByAir.findOne({ where: { id } });

    if (!deliveryAgent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    // Delete related flights & tickets first (if not using CASCADE in DB)
    await DeliveryAgentMultipleFlights.destroy({
      where: { delivery_agent_by_air_id: id },
    });
    await DeliveryAgentFlightTickets.destroy({
      where: { delivery_agent_by_air_id: id },
    });

    // Delete the agent
    await DeliveryAgentByAir.destroy({ where: { id } });

    return successResponse(
      res,
      { message: "Delivery Agent deleted successfully" },
      200
    );
  } catch (error) {
    console.error("Error deleting Delivery Agent By Air:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Status Change Delivery Agent By Air (Admin) *****************/
async function agentByAirStatusChange(req, res) {
  try {
    const user_timezone = req.user?.timezone || 'UTC';

    const { id, status } = req.body;

    const validStatuses = ["active", "inactive"];
    if (!validStatuses.includes(status)) {
      return errorResponse(res, "Invalid status value", 400);
    }

    const agent = await DeliveryAgentByAir.findOne({ where: { id } });
    if (!agent) {
      return errorResponse(res, "Delivery Agent not found", 404);
    }

    agent.status = status;
    await agent.save();

    let title = 'New Air Partner Request';
    let body = `Your Air Partner from ${agent.departure_from} to (${agent.arrival_at}) now ${status} for delivery service.`;
    let action = "admin_accept_air_partner";
    if(status == 'inactive') {
      action = "admin_reject_air_partner";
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

/**************** Get Agent Air Delivery History *****************/
async function getAgentAirDeliveryHistory(req, res) {
  try {
    const { id } = req.params; // userId
    let { search = "", start, limit = 10, sortField, sortOrder } = req.query;

    if (!id) return errorResponse(res, "User ID is required", 400);

    const offset = Number(start) || 0;
    const limitNum = Number(limit);

    // Sorting
    const validSortFields = ["created_at"];
    const field = validSortFields.includes(sortField) ? sortField : "created_at";
    const order = [[field, (sortOrder || "DESC").toUpperCase()]];

    // Base where clause
    const whereClause = { user_id: id };

    // Handle search
    if (search.trim()) {
      const searchTerm = search.trim();

      // First, get IDs of DeliveryAgentByAir records that have matching multipleFlights
      const agentIdsWithMatchingFlights = await DeliveryAgentMultipleFlights.findAll({
        where: {
          [Op.or]: [
            { departure_from: { [Op.iLike]: `%${searchTerm}%` } },
            { arrival_at: { [Op.iLike]: `%${searchTerm}%` } },
            { airline_name: { [Op.iLike]: `%${searchTerm}%` } },
            { flight_number: { [Op.iLike]: `%${searchTerm}%` } },
            { booking_reference: { [Op.iLike]: `%${searchTerm}%` } },
          ],
        },
        attributes: ["delivery_agent_by_air_id"],
        group: ["delivery_agent_by_air_id"],
      });

      const matchingAgentIds = agentIdsWithMatchingFlights.map(
        (flight) => flight.delivery_agent_by_air_id
      );

      whereClause[Op.or] = [
        { departure_from: { [Op.iLike]: `%${searchTerm}%` } },
        { arrival_at: { [Op.iLike]: `%${searchTerm}%` } },
        { passport_number: { [Op.iLike]: `%${searchTerm}%` } },
        ...(matchingAgentIds.length > 0
          ? [{ id: { [Op.in]: matchingAgentIds } }]
          : []),
      ];
    }

    // Fetch flights with pagination
    const flights = await DeliveryAgentByAir.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: DeliveryAgentMultipleFlights,
          as: "multipleFlights",
          required: false,
        },
        {
          model: DeliveryAgentFlightTickets,
          as: "flightTickets",
          attributes: ["id", "image", "public_id", "status"],
        },
      ],
      offset,
      limit: limitNum,
      order,
      distinct: true,
    });

    return successResponse(res, {
      flights: flights.rows,
      totalCount: flights.count,
      currentPage: Math.floor(offset / limitNum) + 1,
      totalPages: Math.ceil(flights.count / limitNum),
    });
  } catch (error) {
    console.error("Error in getAgentAirDeliveryHistory:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Agent By Air Details for user *****************/

async function getAgentByAirDetails(req, res) {
  try {
    const { id } = req.params; // userId

    if (!id) return errorResponse(res, "User ID is required", 400);

    // Fetch only agent details
    const agent = await DeliveryAgentByAir.findOne({
      where: { user_id: id },
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no"],
        },
      ],
    });

    if (!agent) {
      return errorResponse(res, "Agent details not found", 404);
    }

    return successResponse(res, agent);
  } catch (error) {
    console.error("Error in getAgentByAirDetails:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  getAllDeliveryAgentsByAir,
  getDeliveryAgentByAirDetails,
  deleteDeliveryAgentByAir,
  agentByAirStatusChange,
  getAgentAirDeliveryHistory,
  getAgentByAirDetails,
};