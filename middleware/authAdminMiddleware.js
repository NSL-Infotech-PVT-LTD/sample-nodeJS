const jwt = require('jsonwebtoken');
const { Admin } = require('../models'); // Ensure you have an Admin model

const authAdminMiddleware = async (req, res, next) => {
    try {
        // Get token from headers
        const token = req.headers.authorization;

        if (!token) {
            return res.status(401).json({
                success: false,
                code: 401,
                error: "Unauthorized: No token provided"
            });
        }

        // Verify and decode the token
        const decoded = jwt.verify(token.replace("Bearer ", ""), process.env.JWT_SECRET);

        if (!decoded || !decoded.id) {
            return res.status(401).json({
                success: false,
                code: 401,
                error: "Unauthorized: Invalid token"
            });
        }

        // Check if the admin exists in the Admin model
        const admin = await Admin.findByPk(decoded.id);

        if (!admin) {
            return res.status(403).json({
                success: false,
                code: 403,
                error: "Forbidden: Only admins are allowed"
            });
        }

        // Attach admin data to request
        req.admin = admin;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            code: 401,
            error: "Unauthorized: Invalid or expired token"
        });
    }
};

module.exports = authAdminMiddleware;
