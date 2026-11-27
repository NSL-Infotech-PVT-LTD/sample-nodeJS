require('dotenv').config();

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Configuration } = require('../../models');


// GET Configuration by key
const getConfigurationByKey = async (req, res) => {
  try {
    
    const field = req.path.replace('/', ''); // Extract the route path name like "terms_conditions"

    const allowedFields = ['terms_conditions', 'privacy_policies', 'about_us'];
    if (!allowedFields.includes(field)) {
      return errorResponse(res, "Invalid configuration key", 422);
    }

    const config = await Configuration.findOne({
      attributes: [field],
    });

    if (!config) {
      return errorResponse(res, "Configuration not found", 422);
    }

    return successResponse(res, {
      [field]: config[field],
    });
    // return successResponse(res, config[field] );
  } catch (error) {
    console.error('getConfigurationByKey error:', error);
    return errorResponse(res, "Internal Server Error", 500);
  }
};

// Update Configuration Terms Conditions and Privacy Policies
const updateConfiguration = async (req, res) => {
  try {
    const { terms_conditions, privacy_policies } = req.body;

    const config = await Configuration.findOne({
      where: { id: 1},
    });

    if (!config) {
      return errorResponse(res, "Configuration not found", 404);
    }

    // Only update fields that are provided
    if (terms_conditions !== undefined) config.terms_conditions = terms_conditions;
    if (privacy_policies !== undefined) config.privacy_policies = privacy_policies;

    await config.save();

    return successResponse(res, {
      message: "Configuration updated successfully.",
    });
  } catch (error) {
    console.error('updateConfiguration error:', error);
    return errorResponse(res, "Internal Server Error", 500);
  }
};

module.exports = {
  getConfigurationByKey,
  updateConfiguration
};
