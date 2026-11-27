const { Op } = require("sequelize");
const {
  StripeTransfer,
  User,
  CarBooking,
  DeliverySender,
  DeliverySenderByAir,
  Car,
  DeliveryAgent,
  DeliveryAgentByAir,
  DeliveryAgentMultipleFlights,
} = require("../../models");
const {
  successResponse,
  errorResponse,
} = require("../../config/services/responseHandler");

/******************get transation list  *********************/

async function getAllTransactions(req, res) {
  try {
    const {
      start = 0,
      limit = 10,
      search = '',
      sortField = 'created_at',
      sortOrder = 'desc',
      status = '',
      transfer_type = '',
      booking_type = ''
    } = req.query;

    // Build where conditions
    const whereConditions = {};
    
    // Status filter
    if (status && status !== '') {
      whereConditions.status = status;
    }

    // Transfer type filter
    if (transfer_type && transfer_type !== '') {
      whereConditions.transfer_type = transfer_type;
    }

    // Booking type filter
    if (booking_type && booking_type !== '') {
      whereConditions.booking_type = booking_type;
    }

    // Search functionality
    const searchConditions = [];
    if (search && search.trim() !== '') {
      searchConditions.push(
        {
          transfer_id: {
            [Op.iLike]: `%${search}%`
          }
        },
        {
          '$user.name$': {
            [Op.iLike]: `%${search}%`
          }
        },
        {
          '$user.email$': {
            [Op.iLike]: `%${search}%`
          }
        }
      );
    }

    // Combine where conditions
    const finalWhereCondition = {
      ...whereConditions,
      ...(searchConditions.length > 0 && {
        [Op.or]: searchConditions
      })
    };

    // Sorting configuration
    const validSortFields = {
      'created_at': 'created_at',
      'updated_at': 'updated_at',
      'amount': 'amount',
      'status': 'status',
      'transfer_id': 'transfer_id',
      'booking_type': 'booking_type',
      'transfer_type': 'transfer_type',
      'user_name': [{ model: User, as: 'user' }, 'name']
    };

    const orderField = validSortFields[sortField] || 'created_at';
    const orderDirection = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    const { count, rows: transactions } = await StripeTransfer.findAndCountAll({
      where: finalWhereCondition,
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "name", "email", "phone_no"],
          paranoid: false,
        },
        {
          model: CarBooking,
          as: "carBooking",
          attributes: ["id", "status", "pickup_datetime", "drop_datetime", "rental_price"],
          required: false,
        },
        {
          model: DeliverySender,
          as: "deliverySender",
          attributes: [
            "id", "status", "pickup_from_address", "deliver_to_address",
            "package_weight", "offer_fare_amount"
          ],
          required: false,
        },
        {
          model: DeliverySenderByAir,
          as: "deliverySenderByAir",
          attributes: [
            "id", "status", "sender_name", "receiver_name",
            "package_weight", "offer_fare_amount"
          ],
          required: false,
        },
      ],
      order: Array.isArray(orderField) ? [orderField, orderDirection] : [[orderField, orderDirection]],
      offset: parseInt(start),
      limit: parseInt(limit),
      distinct: true, // Important for accurate count with includes
    });

    return successResponse(res, {
      transactions,
      totalCount: count
    }, 200);

  } catch (error) {
    console.error("Error in getTransactionList:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/******************get transation details  *********************/
async function getTransactionDetails(req, res) {
  try {
    const { id } = req.params;

    const transaction = await StripeTransfer.findOne({
      where: { id },
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "name", "email", "phone_no"],
          paranoid: false,
        },
        {
          model: CarBooking,
          as: "carBooking",
          attributes: [
            "id",
            "pickup_datetime",
            "drop_datetime",
            "rental_price",
            "status",
          ],
          include: [
            {
              model: User,
              as: "User",
              attributes: ["id", "name", "email", "phone_no"],
              paranoid: false,
            },
            {
              model: Car,
              as: "Car",
              include: [
                {
                  model: User,
                  as: "User",
                  attributes: ["id", "name", "email", "phone_no"],
                  paranoid: false,
                },
              ],
            },
          ],
        },
        {
          model: DeliverySender,
          as: "deliverySender",
          attributes: [
            "id",
            "pickup_from_address",
            "deliver_to_address",
            "status",
            "package_weight",
            "package_instructions",
            "offer_fare_amount",
            "deliver_enter_name",
            "deliver_phone_no",
            "deliver_email_id",
            "pickup_enter_name",
            "pickup_phone_no",
            "pickup_email_id",
          ],
          include: [
            {
              model: DeliveryAgent,
              as: "deliveryAgent",
              include: [
                {
                  model: User,
                  as: "user",
                  attributes: ["id", "name", "email", "phone_no"],
                  paranoid: false,
                },
              ],
            },
          ],
        },
        {
          model: DeliverySenderByAir,
          as: "deliverySenderByAir",
          attributes: [
            "id",
            "status",
            "sender_name",
            "sender_phone_no",
            "sender_email_id",
            "receiver_name",
            "receiver_phone_no",
            "receiver_email_id",
            "package_weight",
            "package_instructions",
            "offer_fare_amount",
          ],
          include: [
            {
              model: DeliveryAgentByAir,
              as: "assignedAgentFlight",
              include: [
                {
                  model: User,
                  as: "user",
                  attributes: ["id", "name", "email", "phone_no"],
                  paranoid: false,
                },
                {
                  model: DeliveryAgentMultipleFlights,
                  as: "multipleFlights",
                  attributes: [
                    "departure_from",
                    "arrival_at",
                    "flight_number",
                    "departure_date",
                    "arrival_date",
                    "airline_name",
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    if (!transaction) {
      return errorResponse(res, "Transaction not found", 404);
    }

    return successResponse(res, transaction, 200);
  } catch (error) {
    console.error("Error in getTransactionDetails:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}



module.exports = { getAllTransactions, getTransactionDetails };