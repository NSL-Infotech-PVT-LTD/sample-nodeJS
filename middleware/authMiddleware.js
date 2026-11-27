const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authMiddleware = async (req, res, next) => {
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

        // Check if user exists and is not soft deleted
        const user = await User.findOne({
        where: { id: decoded.id },
        paranoid: false, // 👈 include soft-deleted users in search
        });

        if (!user || user.deletedAt) {
        return res.status(401).json({
            success: false,
            code: 401,
            error: "Unauthorized: User account deleted"
        });
        }
        // Attach user data to request
        // req.user = decoded;
        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
                success: false,
                code: 401,
                error: "Unauthorized: Invalid or expired token"
            });

    }
};

module.exports = authMiddleware;
