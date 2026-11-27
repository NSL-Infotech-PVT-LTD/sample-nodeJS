require('dotenv').config();

const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Admin, User, CommissionPercentage } = require('../../models');
const { Op } = require('sequelize');

const cloudinary = require("cloudinary").v2;
// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});


/**************** Get Car Booking Details *************/
async function getadminCommissionPercentageDetails(req, res) {
    try {

        const commissionPercentage = await CommissionPercentage.findOne({
            where: { id: 1 },
        });


        return successResponse(res, commissionPercentage, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/**************** Update Commission Percentage *************/
async function updateCommissionPercentage(req, res) {
    try {
        const { car_rental, package_delivery,  package_delivery_by_air } = req.body;

        // find the record
        const commissionPercentage = await CommissionPercentage.findOne({ where: { id: 1 } });

        if (!commissionPercentage) {
            return errorResponse(res, 'Commission percentage record not found', 404);
        }

        // update the record
        commissionPercentage.car_rental = car_rental ?? commissionPercentage.car_rental;
        commissionPercentage.package_delivery = package_delivery ?? commissionPercentage.package_delivery;
        commissionPercentage.package_delivery_by_air = package_delivery_by_air ?? commissionPercentage.package_delivery_by_air;

        await commissionPercentage.save();

        return successResponse(res, commissionPercentage, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

module.exports = {
    getadminCommissionPercentageDetails,
    updateCommissionPercentage,
};