require("dotenv").config();
const { successResponse, errorResponse } = require("../../config/services/responseHandler");
const { Configuration } = require("../../models");

/**************** Get Configurations *************/
async function getConfigurationDetails(req, res) {
  try {
    const config = await Configuration.findOne({ where: { id: 1 } });

    if (!config) {
      return errorResponse(res, "Configuration record not found", 404);
    }

    return successResponse(res, config, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Update Configurations *************/
async function updateConfigurationDetails(req, res) {
  try {
    const { terms_conditions, privacy_policies, about_us } = req.body;

    let config = await Configuration.findOne({ where: { id: 1 } });

    // If no record exists, create one
    if (!config) {
      config = await Configuration.create({
        terms_conditions: terms_conditions || null,
        privacy_policies: privacy_policies || null,
        about_us: about_us || null,
      });
    } else {
      // Update existing record
      config.terms_conditions = terms_conditions ?? config.terms_conditions;
      config.privacy_policies = privacy_policies ?? config.privacy_policies;
      config.about_us = about_us ?? config.about_us;

      await config.save();
    }

    return successResponse(res, config, 200);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

module.exports = {
  getConfigurationDetails,
  updateConfigurationDetails,
};