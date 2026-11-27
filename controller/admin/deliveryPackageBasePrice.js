require('dotenv').config();

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { DeliveryPackageBasePrice } = require('../../models');

/**************** Get Delivery Package Base Price *************/
async function getDeliveryPackageBasePrice(req, res) {
  try {
    const basePriceRecord = await DeliveryPackageBasePrice.findOne({
      where: { id: 1 }, // Assuming single record with id=1
    });

    if (!basePriceRecord) {
      return errorResponse(res, 'Base price record not found', 404);
    }

    return successResponse(res, basePriceRecord, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Update Delivery Package Base Price *************/
async function updateDeliveryPackageBasePrice(req, res) {
  try {
    // ✅ Include base_price_by_air here
    const {
      base_price,
      per_mile,
      per_pound,
      base_price_by_air,
      per_mile_by_air,
      per_pound_by_air,
    } = req.body;

    const basePriceRecord = await DeliveryPackageBasePrice.findOne({
      where: { id: 1 }, // Assuming single record
    });

    if (!basePriceRecord) {
      return errorResponse(res, 'Base price record not found', 404);
    }

    // ✅ Update all fields
    basePriceRecord.base_price = base_price ?? basePriceRecord.base_price;
    basePriceRecord.base_price_by_air = base_price_by_air ?? basePriceRecord.base_price_by_air;
    basePriceRecord.per_mile = per_mile ?? basePriceRecord.per_mile;
    basePriceRecord.per_pound = per_pound ?? basePriceRecord.per_pound;
    basePriceRecord.per_mile_by_air = per_mile_by_air ?? basePriceRecord.per_mile_by_air;
    basePriceRecord.per_pound_by_air = per_pound_by_air ?? basePriceRecord.per_pound_by_air;

    await basePriceRecord.save();

    return successResponse(res, basePriceRecord, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

module.exports = {
  getDeliveryPackageBasePrice,
  updateDeliveryPackageBasePrice,
};