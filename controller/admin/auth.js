const { Admin, AdminDeviceToken } = require("../../models");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { successResponse, errorResponse } = require("../../config/services/responseHandler");
const { JWT_SECRET } = process.env;

async function login(req, res) {
  try {
    const { email, password, device_token } = req.body;

    let admin = await Admin.findOne({ where: { email } });
    if (!admin) return errorResponse(res, "Admin not found", 422);

    const isPasswordValid = await bcrypt.compare(password, admin.password);
    if (!isPasswordValid) return errorResponse(res, "Invalid email or password", 422);

    const payload = { id: admin.id, email: admin.email, name: admin.name };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

    // ✅ Save device token if provided
    const { deviceToken } = req.body;
    if (deviceToken) {
      await AdminDeviceToken.findOrCreate({
        where: { device_token: deviceToken },
        defaults: { device_token: deviceToken },
      });
    }

    return successResponse(res, {
      message: "Admin Login successful",
      name: admin.name,
      token,
    });
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

// Logout API: Remove device token
async function logout(req, res) {
  try {
    const { device_token } = req.body;
    if (!device_token) {
      return errorResponse(res, "device_token is required", 400);
    }
    const deleted = await AdminDeviceToken.destroy({ where: { device_token } });
    if (deleted) {
      return successResponse(res, { message: "Device token removed" });
    } else {
      return errorResponse(res, "Device token not found", 404);
    }
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

async function saveDeviceToken(req, res) {
  try {
    const { device_token } = req.body;

    if (!device_token) {
      return errorResponse(res, "device_token is required", 400);
    }

    await AdminDeviceToken.findOrCreate({
      where: { device_token },
      defaults: { device_token },
    });

    return successResponse(res, { message: "Device token saved" });
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}


module.exports = { login, logout, saveDeviceToken };