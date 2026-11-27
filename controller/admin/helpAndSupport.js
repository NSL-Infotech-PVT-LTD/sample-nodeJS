const { HelpAndSupport, User } = require("../../models");
const { successResponse, errorResponse } = require("../../config/services/responseHandler");
const { Op } = require("sequelize");
/**************** Get All Help and Support Tickets (Admin) *************/

async function getHelpAndSupportTickets(req, res) {
  try {
    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    // Filters & sorting
    const { search, status, sortField, sortOrder } = req.query;

    // Dynamic where clause
    const whereClause = {};
    if (status) whereClause.status = status;

    if (search) {
      whereClause[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Sorting defaults
    const orderField = sortField || "createdAt";
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC";

    // Fetch tickets
    const { rows, count } = await HelpAndSupport.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no"],
        },
      ],
      attributes: ["id", "user_id", "title", "description", "status", "createdAt", "updatedAt"],
      order: [[orderField, orderDirection]],
      limit,
      offset,
    });

    return successResponse(res, {
      tickets: rows,
      pagination: {
        totalItems: count,
        itemsPerPage: limit,
        currentPage: page,
        totalPages: Math.ceil(count / limit),
        hasNextPage: page * limit < count,
        hasPrevPage: page > 1,
        nextPage: page * limit < count ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      },
    });
  } catch (error) {
    console.error("Error fetching help and support tickets:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}



/**************** status change******************/
async function changeHelpAndSupportStatus(req, res) {
  try {
    const { id, status } = req.body; // read from body

    // Validate input
    const allowedStatuses = ["pending", "resolved", "rejected", "in_progress"];
    if (!id || !status || !allowedStatuses.includes(status)) {
      return errorResponse(res, "Invalid or missing id/status", 422);
    }

    // Find the ticket
    const ticket = await HelpAndSupport.findOne({ where: { id } });
    if (!ticket) {
      return errorResponse(res, "Ticket not found", 404);
    }

    // Update status
    await ticket.update({ status });

    return successResponse(res, {
      message: `Ticket status updated to ${status}`,
      ticket,
    }, 200);

  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


module.exports = { getHelpAndSupportTickets, changeHelpAndSupportStatus };