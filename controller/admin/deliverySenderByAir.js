require("dotenv").config();
const { Op } = require("sequelize");

const {
  successResponse,
  errorResponse,
} = require("../../config/services/responseHandler");

const {
  User,
  DeliverySenderByAir,
  DeliveryAgentByAir,
  DeliveryAgentMultipleFlights,
  DeliveryAgentFlightTickets,
} = require("../../models");

/**************** Get All Delivery Senders (Admin) *************/

async function getAllDeliverySendersByAir(req, res) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { status, search, sortField, sortOrder } = req.query;

    // dynamic where clause
    const whereClause = {};
    if (status) whereClause.status = status;

    if (search) {
      whereClause[Op.or] = [
        { sender_name: { [Op.iLike]: `%${search}%` } },
        { receiver_name: { [Op.iLike]: `%${search}%` } },
        { sender_email_id: { [Op.iLike]: `%${search}%` } },
        { receiver_email_id: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Sorting defaults
    const orderField = sortField || "created_at"; // default column
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC"; // default DESC

    const { rows, count } = await DeliverySenderByAir.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no", "profileimage"],
        },
        {
          model: DeliveryAgentByAir,
          as: "assignedAgentFlight",
          include: [
            {
              model: User,
              as: "user",
              paranoid: false,
              attributes: ["id", "name", "email", "phone_no", "profileimage"],
            },
            { model: DeliveryAgentMultipleFlights, as: "multipleFlights" },
            { model: DeliveryAgentFlightTickets, as: "flightTickets" },
          ],
        },
      ],
      order: [[orderField, orderDirection]],
      limit,
      offset,
    });

    return successResponse(
      res,
      {
        message: "Delivery Sender By Air list fetched successfully",
        data: rows,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(count / limit),
          totalItems: count,
          itemsPerPage: limit,
          hasNextPage: page * limit < count,
          hasPrevPage: page > 1,
          nextPage: page * limit < count ? page + 1 : null,
          prevPage: page > 1 ? page - 1 : null,
        },
      },
      200
    );
  } catch (error) {
    console.error("Error in getAllDeliverySendersByAir:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Delivery Sender Details (Admin) *************/

async function getDeliverySenderByAirDetails(req, res) {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, "Invalid id parameter", 422);
    }

    const senderByAir = await DeliverySenderByAir.findOne({
      where: { id: parsedId },
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: [
            "id",
            "name",
            "email",
            "phone_no",
            "profileimage",
            "status",
          ],
        },
        {
          model: DeliveryAgentByAir,
          as: "assignedAgentFlight",
          include: [
            {
              model: User,
              as: "user",
              paranoid: false,
              attributes: ["id", "name", "email", "phone_no", "profileimage"],
            },
            { model: DeliveryAgentMultipleFlights, as: "multipleFlights" },
            { model: DeliveryAgentFlightTickets, as: "flightTickets" },
          ],
        },
      ],
    });

    if (!senderByAir) {
      return errorResponse(res, "Delivery Sender By Air not found", 404);
    }

    return successResponse(
      res,
      {
        message: "Delivery Sender By Air details fetched successfully",
        data: senderByAir,
      },
      200
    );
  } catch (error) {
    console.error("Error in getDeliverySenderByAirDetails:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Get Delivery Senders By Air for a User (Admin) *****************/
async function getDeliverySendersByAirByUser(req, res) {
  try {
    const { id } = req.params; // User ID
    let { page = 1, limit = 10, search, status, sortField, sortOrder } = req.query;

    if (!id) {
      return errorResponse(res, "User ID is required", 400);
    }

    page = parseInt(page);
    limit = parseInt(limit);
    const offset = (page - 1) * limit;

    // dynamic where clause
    const whereClause = { user_id: id };
    if (status) whereClause.status = status;

    if (search) {
      whereClause[Op.or] = [
        { sender_name: { [Op.iLike]: `%${search}%` } },
        { receiver_name: { [Op.iLike]: `%${search}%` } },
        { sender_email_id: { [Op.iLike]: `%${search}%` } },
        { receiver_email_id: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Sorting defaults
    const orderField = sortField || "created_at"; 
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC";

    const { rows, count } = await DeliverySenderByAir.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no", "profileimage"],
        },
        {
          model: DeliveryAgentByAir,
          as: "assignedAgentFlight",
          include: [
            {
              model: User,
              as: "user",
              paranoid: false,
              attributes: ["id", "name", "email", "phone_no", "profileimage"],
            },
            { model: DeliveryAgentMultipleFlights, as: "multipleFlights" },
            { model: DeliveryAgentFlightTickets, as: "flightTickets" },
          ],
        },
      ],
      order: [[orderField, orderDirection]],
      limit,
      offset,
    });

    return successResponse(
      res,
      {
        message: "Delivery Senders By Air for user fetched successfully",
        data: rows,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(count / limit),
          totalItems: count,
          itemsPerPage: limit,
          hasNextPage: page * limit < count,
          hasPrevPage: page > 1,
          nextPage: page * limit < count ? page + 1 : null,
          prevPage: page > 1 ? page - 1 : null,
        },
      },
      200
    );
  } catch (error) {
    console.error("Error in getDeliverySendersByAirByUser:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}



module.exports = {
  getAllDeliverySendersByAir,
  getDeliverySenderByAirDetails,
  getDeliverySendersByAirByUser,
};