const {
  User,
  CarType,
  DeliverySender,
  DeliverySenderPackageImage,
  DeliveryAgent,
} = require("../../models");
const {
  successResponse,
  errorResponse,
} = require("../../config/services/responseHandler");
const { Op } = require("sequelize");

/**************** Get All Delivery Sender Requests (Admin) *************/

async function getDeliverySenderList(req, res) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (req.query.status) {
      whereClause.status = req.query.status;
    }

    const include = [
      {
        model: User,
        as: "sender",
        paranoid: false,
        attributes: ["id", "name", "profileimage", "address", "email"],
      },
      {
        model: DeliveryAgent,
        as: "deliveryAgent",
        attributes: [
          "id",
          "user_id",
          "car_type",
          "vehicle_name",
          "vehicle_number",
          "model_year",
          "package_weight",
          "status",
        ],
        include: [
          {
            model: User,
            as: "user",
            paranoid: false,
            attributes: ["id", "name", "profileimage", "address"],
          },
        ],
        required: false,
      },
    ];

    // ✅ search by pickup, deliver, sender
    if (req.query.search) {
      const search = req.query.search.trim();
      whereClause[Op.or] = [
        { pickup_from_address: { [Op.iLike]: `%${search}%` } },
        { deliver_to_address: { [Op.iLike]: `%${search}%` } },
        { "$sender.name$": { [Op.iLike]: `%${search}%` } },
      ];
    }

    // ✅ Sorting: default by created_at DESC
    const sortField = req.query.sortField || "created_at";
    const sortOrder = req.query.sortOrder === "asc" ? "ASC" : "DESC";

    const { rows: deliverySenders, count: total } =
      await DeliverySender.findAndCountAll({
        where: whereClause,
        attributes: [
          "id",
          "user_id",
          "assigned_agent_id",
          "pickup_from_address",
          "pickup_phone_no",
          "pickup_enter_name",
          "pickup_email_id",
          "deliver_to_address",
          "deliver_phone_no",
          "deliver_enter_name",
          "deliver_email_id",
          "package_weight",
          "package_instructions",
          "offer_fare_amount",
          "status",
          "created_at",
        ],
        include,
        order: [[sortField, sortOrder]],
        limit,
        offset,
      });

    return successResponse(
      res,
      {
        message: "Delivery sender list fetched successfully",
        deliverySenders,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit,
        },
      },
      200
    );
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}



/**************** Get Delivery Sender Details (Admin) *************/
async function getDeliverySenderDetailsById(req, res) {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id, 10);
    if (Number.isNaN(parsedId)) {
      return errorResponse(res, "Invalid id parameter", 422);
    }

    const deliverySender = await DeliverySender.findOne({
      where: { id: parsedId },
      attributes: [
        "id",
        "user_id",
        "assigned_agent_id",
        "offer_fare_amount",
        "status",
        "pickup_from_address",
        "pickup_phone_no",
        "pickup_enter_name",
        "pickup_email_id",
        "deliver_to_address",
        "deliver_phone_no",
        "deliver_enter_name",
        "deliver_email_id",
        "package_weight",
        "package_instructions",
        "delivery_start_image",
        "delivery_complete_image",
        ["created_at", "createdAt"],
      ],
      include: [
        {
          model: User,
          as: "sender",
          paranoid: false,
          attributes: ["id", "name", "profileimage", "address","email"],
        },
        {
          model: DeliverySenderPackageImage,
          as: "packageImages",
          attributes: ["id", "image", "public_id"],
          where: { status: "active" },
          required: false,
        },
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: [
            "id",
            "user_id",
            "car_type",
            "vehicle_name",
            "vehicle_number",
            "model_year",
            "package_weight",
            "status",
          ],
          required: false,
          include: [
            {
              model: User,
              as: "user",
              paranoid: false,
              attributes: ["id", "name", "profileimage", "address"],
            },
          ],
        },
      ],
    });

    if (!deliverySender) {
      return errorResponse(res, "Delivery Sender not found", 404);
    }

    return successResponse(res, deliverySender, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/**************** Get Delivery Senders By User (Admin) *****************/

async function getDeliverySendersByUser(req, res) {
  try {
    const { id } = req.params; // User ID
    const { search, start, limit, sortField, sortOrder } = req.query;

    if (!id) {
      return errorResponse(res, "User ID is required", 400);
    }

    const offset = Number(start) || 0;
    const limitNum = Number(limit) || 10;

    // Build optional search
    const whereCondition = {
      user_id: id,
      ...(search
        ? {
            [Op.or]: [
              { pickup_from_address: { [Op.iLike]: `%${search}%` } },
              { deliver_to_address: { [Op.iLike]: `%${search}%` } },
              { status: { [Op.iLike]: `%${search}%` } },
              { "$sender.name$": { [Op.iLike]: `%${search}%` } },
              { "$sender.email$": { [Op.iLike]: `%${search}%` } },
            ],
          }
        : {}),
    };

    // Determine sorting
    const sortColumn = sortField || "created_at";
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC";

    // Count total records
    const totalCount = await DeliverySender.count({
      where: whereCondition,
      include: [
        {
          model: User,
          as: "sender",
          paranoid: false,
          attributes: [],
        },
      ],
      distinct: true,
    });

    // Fetch records
    const deliverySenders = await DeliverySender.findAll({
      where: whereCondition,
      attributes: [
        "id",
        "user_id",
        "assigned_agent_id",
        "pickup_from_address",
        "pickup_phone_no",
        "pickup_enter_name",
        "pickup_email_id",
        "deliver_to_address",
        "deliver_phone_no",
        "deliver_enter_name",
        "deliver_email_id",
        "package_weight",
        "package_instructions",
        "offer_fare_amount",
        "status",
        "delivery_start_image",
        "delivery_complete_image",
        ["created_at", "createdAt"], // alias for frontend
      ],
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: [
            "id",
            "user_id",
            "car_type",
            "vehicle_name",
            "vehicle_number",
            "model_year",
            "package_weight",
            "status",
          ],
          required: false,
          include: [
            {
              model: User,
              as: "user",
              paranoid: false,
              attributes: ["id", "name", "profileimage", "address"],
            },
          ],
        },
        {
          model: User,
          as: "sender",
          paranoid: false,
          attributes: ["id", "name", "email", "profileimage", "address"],
        },
      ],
      order: [[sortColumn, orderDirection]],
      offset,
      limit: limitNum,
      distinct: true,
    });

    return successResponse(res, { deliverySenders, totalCount }, 200);
  } catch (error) {
    console.error("Error fetching delivery senders by user:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  getDeliverySenderList,
  getDeliverySenderDetailsById,
  getDeliverySendersByUser,
};