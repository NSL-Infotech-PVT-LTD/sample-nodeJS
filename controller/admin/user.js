require('dotenv').config();
const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Admin,User } = require('../../models');
const { Op } = require('sequelize');

/**************** All Users List *************/
async function userList(req, res) {
  try {
    let { start, limit, search, sortField, sortOrder } = req.query;

    const offset = Number(start) || 0;
    const pageLimit = Number(limit) || 10;
    const orderField = sortField || "createdAt";
    const orderDirection = sortOrder === "asc" ? "ASC" : "DESC"; // default DESC

    const whereCondition= {};

    if (search) {
      whereCondition[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { rows: users, count: totalCount } = await User.findAndCountAll({
      where: whereCondition,
      offset,
      limit: pageLimit,
      order: [[orderField, orderDirection]],
    });

    return successResponse(res, { users, totalCount });
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** User Details *************/
async function userDetails(req, res) {
    try {
        const { id } = req.params;

        // Find user by ID
        const user = await User.findOne({ where: { id } });

        if (!user) {
            return errorResponse(res, "user user not found", 404);
        }

        return successResponse(res, user);
    } catch (error) {
        console.error(error);
        return errorResponse(res, "Internal server error", 500);
    }
}

/**************** User Delete *************/
async function deleteUser(req, res) {
    try {
        const { id } = req.params;

        // Find user by ID
        const user = await User.findOne({ where: { id } });

        if (!user) {
            return errorResponse(res, "user user not found", 404);
        }

        // Delete user
        await user.destroy();

        return successResponse(res, "user user deleted successfully");
    } catch (error) {
        console.error(error);
        return errorResponse(res, "Internal server error", 500);
    }
}

/**************** User Status Changed *************/
async function userStatusChange(req, res) {
    try {
        // const { id } = req.params;
        const { id,status } = req.body;

        // Validate status value
        const validStatuses = ["active", "inactive", "banned"];
        if (!validStatuses.includes(status)) {
            return errorResponse(res, "Invalid status value", 400);
        }

        // Find the user user by ID
        const user = await User.findOne({ where: { id } });

        if (!user) {
            return errorResponse(res, "user user not found", 404);
        }

        // Update user status
        user.status = status;
        await user.save();

        return successResponse(res, `User status updated to ${status} successfully`);
    } catch (error) {
        console.error(error);
        return errorResponse(res, "Internal server error", 500);
    }
}


module.exports = {
    userList,
    userDetails,
    deleteUser,
    userStatusChange,
};