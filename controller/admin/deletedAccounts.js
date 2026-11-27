require("dotenv").config();

const { DeleteAccountReason, User, DeletedAccount} = require("../../models");
const { successResponse, errorResponse } = require("../../config/services/responseHandler");
const { Op } = require("sequelize");

/**************** Get All Delete Reasons (Admin) *************/
async function getAllDeleteReasons(req, res) {
  try {
    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    // Search & sorting
    const { search, sortField, sortOrder } = req.query;

    const whereClause = {};
    if (search) {
      whereClause.reason = { [Op.iLike]: `%${search}%` };
    }

    const orderBy = sortField || "createdAt";
    const orderDirection = sortOrder?.toLowerCase() === "asc" ? "ASC" : "DESC";

    const { rows, count } = await DeleteAccountReason.findAndCountAll({
      where: whereClause,
      order: [[orderBy, orderDirection]],
      limit,
      offset,
    });

    return successResponse(res, {
      deleteReasons: rows,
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
    console.error("Error fetching delete reasons:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


/******************************* Add New Reason ******************/
async function addDeleteReason(req, res) {
  try {
    const { reason, status = "active" } = req.body;
    
    if (!reason || reason.trim() === "") {
      return errorResponse(res, "Reason is required", 422);
    }

    // Check if reason already exists
    const existingReason = await DeleteAccountReason.findOne({
      where: {
        reason: { [Op.iLike]: reason.trim() }
      }
    });

    if (existingReason) {
      return errorResponse(res, "This reason already exists", 409);
    }

    const newReason = await DeleteAccountReason.create({ 
      reason: reason.trim(), 
      status 
    });
    
    return successResponse(res, newReason, 201);
  } catch (error) {
    console.error("Error adding delete reason:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/******************************* Edit/Update Reason ******************/
async function editDeleteReason(req, res) {
  try {
    const { id } = req.params;
    const { reason, status } = req.body;

    // Validation
    if (!reason || reason.trim() === "") {
      return errorResponse(res, "Reason is required", 422);
    }

    if (status && !["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value. Must be 'active' or 'inactive'", 422);
    }

    // Check if reason exists
    const existingReason = await DeleteAccountReason.findOne({ where: { id } });
    if (!existingReason) {
      return errorResponse(res, "Reason not found", 404);
    }

    // Check if the new reason text already exists (excluding current record)
    if (reason.trim().toLowerCase() !== existingReason.reason.toLowerCase()) {
      const duplicateReason = await DeleteAccountReason.findOne({
        where: {
          reason: { [Op.iLike]: reason.trim() },
          id: { [Op.ne]: id } // Exclude current record
        }
      });

      if (duplicateReason) {
        return errorResponse(res, "This reason already exists", 409);
      }
    }

    // Prepare update data
    const updateData = {
      reason: reason.trim(),
    };

    // Only update status if provided
    if (status) {
      updateData.status = status;
    }

    // Update the reason
    await existingReason.update(updateData);

    // Fetch updated reason
    const updatedReason = await DeleteAccountReason.findOne({ where: { id } });

    return successResponse(res, {
      message: "Reason updated successfully",
      data: updatedReason
    });
  } catch (error) {
    console.error("Error updating delete reason:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/******************************* Delete Reason ******************/
async function deleteReason(req, res) {
  try {
    const { id } = req.params;
    
    const reason = await DeleteAccountReason.findOne({ where: { id } });
    if (!reason) {
      return errorResponse(res, "Reason not found", 404);
    }

    // Check if reason is being used by deleted accounts
    const usageCount = await DeletedAccount.count({
      where: { delete_account_reason_id: id }
    });

    if (usageCount > 0) {
      return errorResponse(res, 
        `Cannot delete this reason. It is currently being used by ${usageCount} deleted account(s). Please reassign or remove those references first.`, 
        409
      );
    }

    await reason.destroy();
    return successResponse(res, { 
      message: "Reason deleted successfully",
      deletedId: parseInt(id)
    });
  } catch (error) {
    console.error("Error deleting delete reason:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/******************************* Change Status of Reason ******************/
async function changeReasonStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!status || !["active", "inactive"].includes(status)) {
      return errorResponse(res, "Invalid status value. Must be 'active' or 'inactive'", 422);
    }

    const reason = await DeleteAccountReason.findOne({ where: { id } });
    if (!reason) {
      return errorResponse(res, "Reason not found", 404);
    }

    // Check if status is actually changing
    if (reason.status === status) {
      return successResponse(res, { 
        message: `Status is already ${status}`,
        data: reason
      });
    }

    await reason.update({ status });
    
    return successResponse(res, { 
      message: `Status updated to ${status}`,
      data: reason
    });
  } catch (error) {
    console.error("Error updating reason status:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/*********************** Get All Deleted Accounts ****************************/
async function getDeletedAccounts(req, res) {
  try {
    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    // Search and sorting
    const { search, sortField, sortOrder } = req.query;

    // Build dynamic where clause
    const whereClause = {};
    if (search) {
      whereClause[Op.or] = [
        { "$user.name$": { [Op.iLike]: `%${search}%` } },
        { "$user.email$": { [Op.iLike]: `%${search}%` } },
        { "$user.phone_no$": { [Op.iLike]: `%${search}%` } },
        { reason: { [Op.iLike]: `%${search}%` } }, // Also search in custom reason
      ];
    }

    // Sorting defaults
    const orderField = sortField || "createdAt";
    const orderDirection = sortOrder?.toLowerCase() === "asc" ? "ASC" : "DESC";

    // Fetch deleted accounts
    const { rows, count } = await DeletedAccount.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "user",
          paranoid: false,
          attributes: ["id", "name", "email", "phone_no"],
        },
        {
          model: DeleteAccountReason,
          as: "deleteReason",
          attributes: ["id", "reason"],
        },
      ],
      order: [[orderField, orderDirection]],
      limit,
      offset,
    });

    return successResponse(res, {
      deletedAccounts: rows,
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
    console.error("Error fetching deleted accounts:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  getAllDeleteReasons,
  addDeleteReason,
  editDeleteReason,
  deleteReason,
  changeReasonStatus,
  getDeletedAccounts
};