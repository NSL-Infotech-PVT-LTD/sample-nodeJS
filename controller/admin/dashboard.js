require('dotenv').config();
const { fn, col, where, literal } = require('sequelize');

const sendEmail = require('../../config/services/emailServices');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const { Admin, User, Car, DeliveryAgentByAir, DeliveryAgent, CarType } = require('../../models');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**************** All Users List *************/
async function allDetails(req, res) {
  try {
    // Fetch all users
    const users = await User.findAll();

    // Count total cars
    const totalCars = await Car.count();

    // Count total car-types
    const totalCarTypes = await CarType.count();

    //Count total agents by air 
    const totalAgentsByAir = await DeliveryAgentByAir?.count();

    //Count total agents by road
    const totalAgentsByRoad = await DeliveryAgent?.count();

    // Count users by interest (each flag independently)
    const counts = {
      wants_to_rent_car: users.filter(u => u.wants_to_rent_car === '1').length,
      wants_to_list_car: users.filter(u => u.wants_to_list_car === '1').length,
      wants_to_deliver_package: users.filter(u => u.wants_to_deliver_package === '1').length,
      wants_to_send_package: users.filter(u => u.wants_to_send_package === '1').length,
      // NEW:
      wants_to_deliver_package_by_air: users.filter(u => u.wants_to_deliver_package_by_air === '1').length,
      wants_to_send_package_by_air: users.filter(u => u.wants_to_send_package_by_air === '1').length,
    };

    // Denominator that will be treated as "100 %"
    // Protect against divide‑by‑zero
    const totalInterestVotes =
      Object.values(counts).reduce((a, b) => a + b, 0) || 1;

    // Convert to percentages so the six add up to 100
    const toPct = c => Number(((c / totalInterestVotes) * 100).toFixed(2));

    const percentages = {
      wants_to_rent_car: toPct(counts.wants_to_rent_car),
      wants_to_list_car: toPct(counts.wants_to_list_car),
      wants_to_deliver_package: toPct(counts.wants_to_deliver_package),
      wants_to_send_package: toPct(counts.wants_to_send_package),
      // NEW:
      wants_to_deliver_package_by_air: toPct(counts.wants_to_deliver_package_by_air),
      wants_to_send_package_by_air: toPct(counts.wants_to_send_package_by_air),
    };

    const data = {
      totals: {
        users: users.length,
        earnings: 0,     // placeholder
        cars: totalCars,  // total cars count
       car_types: totalCarTypes, // total car-types count
        delivery_agents_by_air: totalAgentsByAir, // total delivery agents by air
        delivery_agents_by_road: totalAgentsByRoad, // total delivery agents by road
      },
      account_summary: {
        count: counts,          // raw numbers
        percentage: percentages // these six sum to 100
      },
    };

    return successResponse(res, data);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

async function userCountWithFilter(req, res) {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();

    const rows = await User.findAll({
      attributes: [
        [fn('DATE_TRUNC', 'month', col('createdAt')), 'month'],
        [fn('COUNT', literal(1)), 'count']
      ],
      where: where(fn('DATE_PART', 'year', col('createdAt')), year),
      group: [fn('DATE_TRUNC', 'month', col('createdAt'))],
      order: [[fn('DATE_TRUNC', 'month', col('createdAt')), 'ASC']],
      raw: true
    });

    // Create a full 12-month response with default count 0
    const result = MONTH_NAMES.map((name) => ({
      month: name,
      count: 0
    }));

    for (const row of rows) {
      const monthIndex = new Date(row.month).getUTCMonth(); // 0-based
      result[monthIndex].count = parseInt(row.count, 10);
    }

    return successResponse(res, result);
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

module.exports = {
  allDetails,
  userCountWithFilter,
};