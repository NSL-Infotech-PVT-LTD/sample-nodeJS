require('dotenv').config();

const streamifier = require('streamifier');
const sendEmail = require('../../config/services/emailServices');
const firebaseService = require('../../config/services/firebaseService');

const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const { AdminDeviceToken, DeviceToken, CarBooking, User, Car, CarType, CarImage, CarDocumentImage, CarBookingDocumentImage, UnuploadedImage, CommissionPercentage, sequelize } = require('../../models');
const { where, Op, literal, Sequelize } = require('sequelize');

const moment = require('moment-timezone');
// Configure Cloudinary
const cloudinary = require("cloudinary").v2;
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});


/***************** List Car For Rent *****************/
async function getAllCarList(req, res) {
    try {
        const { latitude, longitude, pickup_datetime, drop_datetime, car_type, timezone } = req.query;
        const radius = req.query.radius || 10;
        const page = parseInt(req.query.page) || 1;
        const limit = 10;
        const offset = (page - 1) * limit;
        const user_id = req.user.id;

        if (!latitude || !longitude || !timezone) {
            return errorResponse(res, 'latitude, longitude and timezone are required.', 422);
        }

        if (!pickup_datetime || !drop_datetime) {
            return errorResponse(res, 'pickup_datetime and drop_datetime are required.', 422);
        }

        const requestedPickupUTC = moment.tz(pickup_datetime, timezone)
            .subtract(12, 'hours')
            .utc()
            .format("YYYY-MM-DD HH:mm:ss");

        const requestedDropUTC = moment.tz(drop_datetime, timezone)
            .add(12, 'hours')
            .utc()
            .format("YYYY-MM-DD HH:mm:ss");

        // Subquery: Find all car IDs that are already booked in the given range (with buffer)
        // const bookedCarIds = await CarBooking.findAll({
        //     attributes: ['car_id'],
        //     where: {
        //         status: 'accept',
        //         [Op.or]: [
        //         sequelize.where(
        //             sequelize.literal(`(pickup_datetime::timestamp AT TIME ZONE timezone)`),
        //             { [Op.between]: [requestedPickupUTC, requestedDropUTC] }
        //         ),
        //         sequelize.where(
        //             sequelize.literal(`(drop_datetime::timestamp AT TIME ZONE timezone)`),
        //             { [Op.between]: [requestedPickupUTC, requestedDropUTC] }
        //         ),
        //         {
        //             [Op.and]: [
        //             sequelize.where(
        //                 sequelize.literal(`(pickup_datetime::timestamp AT TIME ZONE timezone)`),
        //                 { [Op.lte]: requestedPickupUTC }
        //             ),
        //             sequelize.where(
        //                 sequelize.literal(`(drop_datetime::timestamp AT TIME ZONE timezone)`),
        //                 { [Op.gte]: requestedDropUTC }
        //             )
        //             ]
        //         }
        //         ]
        //     },
        //     raw: true
        // });
        const bookedCarIds = await CarBooking.findAll({
            attributes: ['car_id'],
            where: {
                status: 'accept',
                [Op.or]: [
                    // Case 1: pickup is within requested range
                    sequelize.where(
                        sequelize.literal(`(pickup_datetime::timestamp AT TIME ZONE timezone)`),
                        { [Op.between]: [requestedPickupUTC, requestedDropUTC] }
                    ),

                    // Case 2: drop (or extension_drop if present) is within requested range
                    sequelize.where(
                        sequelize.literal(`(COALESCE(extension_drop_datetime, drop_datetime)::timestamp AT TIME ZONE timezone)`),
                        { [Op.between]: [requestedPickupUTC, requestedDropUTC] }
                    ),

                    // Case 3: booking fully covers the requested range
                    {
                        [Op.and]: [
                            sequelize.where(
                                sequelize.literal(`(pickup_datetime::timestamp AT TIME ZONE timezone)`),
                                { [Op.lte]: requestedPickupUTC }
                            ),
                            sequelize.where(
                                sequelize.literal(`(COALESCE(extension_drop_datetime, drop_datetime)::timestamp AT TIME ZONE timezone)`),
                                { [Op.gte]: requestedDropUTC }
                            )
                        ]
                    }
                ]
            },
            raw: true
        });


        // Subquery: Find all car IDs that the current user has already booked (excluding cancelled and completed)
        const userBookedCarIds = await CarBooking.findAll({
            attributes: ['car_id'],
            where: {
                user_id: user_id,
                booking_status: {
                    [Op.notIn]: ['cancel', 'completed']
                }
            },
            raw: true
        });

        const bookedCarIdArray = bookedCarIds.map(b => b.car_id);
        const userBookedCarIdArray = userBookedCarIds.map(b => b.car_id);

        // Combine both arrays to exclude cars that are either booked by others or already booked by the user
        const allExcludedCarIds = [...new Set([...bookedCarIdArray, ...userBookedCarIdArray])];

        const carWhereClause = {
            id: { [Op.notIn]: allExcludedCarIds },
            status: 'active',
            user_id: { [Op.ne]: user_id }, // Exclude cars owned by the user
            [Op.and]: [
                sequelize.where(
                    sequelize.literal(`
            6371 * acos(
              cos(radians(${latitude})) *
              cos(radians(CAST("pickup_latitude" AS DOUBLE PRECISION))) *
              cos(radians(CAST("pickup_longitude" AS DOUBLE PRECISION)) - radians(${longitude})) +
              sin(radians(${latitude})) *
              sin(radians(CAST("pickup_latitude" AS DOUBLE PRECISION)))
            )
          `),
                    '<=',
                    radius
                )
            ]
        };

        if (car_type) {
            carWhereClause.car_type = car_type;
        }

        const cars = await Car.findAll({
            attributes: {
                include: [
                    [
                        sequelize.literal(`
              6371 * acos(
                cos(radians(${latitude})) *
                cos(radians(CAST("pickup_latitude" AS DOUBLE PRECISION))) *
                cos(radians(CAST("pickup_longitude" AS DOUBLE PRECISION)) - radians(${longitude})) +
                sin(radians(${latitude})) *
                sin(radians(CAST("pickup_latitude" AS DOUBLE PRECISION)))
              )
            `),
                        'distance'
                    ]
                ]
            },
            where: carWhereClause,
            include: [
                {
                    model: CarImage,
                    attributes: ['id', 'image', 'public_id', 'status']
                }
            ],
            order: [[sequelize.literal('distance'), 'ASC']],
            limit: limit,
            offset: offset
        });

        return successResponse(res, {
            currentPage: page,
            perPage: limit,
            results: cars
        }, 200);

    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}
async function getNearbyCars(req, res) {
    try {
        const { latitude, longitude, car_type } = req.query;
        const radius = req.query.radius || 10;
        const page = parseInt(req.query.page) || 1;
        const limit = 10;
        const offset = (page - 1) * limit;
        const user_id = req.user.id;

        if (!latitude || !longitude) {
            return errorResponse(res, 'latitude and longitude are required.', 422);
        }

        const distanceExpr = sequelize.literal(`
            6371 * acos(
              cos(radians(${latitude})) *
              cos(radians(CAST("pickup_latitude" AS DOUBLE PRECISION))) *
              cos(radians(CAST("pickup_longitude" AS DOUBLE PRECISION)) - radians(${longitude})) +
              sin(radians(${latitude})) *
              sin(radians(CAST("pickup_latitude" AS DOUBLE PRECISION)))
            )
        `);

        const carWhereClause = {
            status: 'active',
            user_id: { [Op.ne]: user_id }, // Exclude cars owned by the requesting user
            [Op.and]: [
                sequelize.where(distanceExpr, '<=', radius)
            ]
        };

        if (car_type) {
            carWhereClause.car_type = car_type;
        }

        const cars = await Car.findAll({
            attributes: {
                include: [
                    [distanceExpr, 'distance']
                ]
            },
            where: carWhereClause,
            include: [
                {
                    model: CarImage,
                    attributes: ['id', 'image', 'public_id', 'status']
                }
            ],
            order: [[sequelize.literal('distance'), 'ASC']],
            limit: limit,
            offset: offset
        });

        return successResponse(res, {
            currentPage: page,
            perPage: limit,
            results: cars
        }, 200);

    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}
/***************** Get Car all detials ****************/
async function getCarDetails(req, res) {
    try {
        const { id } = req.params;

        const car = await Car.findOne({
            where: { id },
            include: [
                { model: CarType, attributes: ['id', 'type', 'image'] },
                { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
                { model: CarDocumentImage, attributes: ['id', 'image'] },
                { model: User, attributes: ['id', 'name', 'profileimage', 'address'] },
            ]
        });

        if (!car) {
            return errorResponse(res, 'Car not found', 404);
        }

        return successResponse(res, car, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Book Car For Rent *****************/
async function createBooking(req, res) {
    try {
        const user_id = req.user.id;
        const user_name = req.user.name;
        const user_timezone = req.user?.timezone || 'UTC';

        const {
            car_id,
            pickup_datetime,
            drop_datetime,
            address_name,
            address_latitude,
            address_longitude,
            rental_price,
            security_deposit,
            payment_price,
            status,
            booking_status,
            timezone,
            driving_license_no,
            calculated_price_json,
            public_ids
        } = req.body;


        // Get user data to check Stripe customer ID
        const user = await User.findByPk(user_id);
        if (!user) {
            return errorResponse(res, 'User not found', 404);
        }

        // Check if user has Stripe customer ID
        if (!user.stripe_customer_id) {
            return errorResponse(res, 'User must have a Stripe account to make bookings. Please create a Stripe account first.', 422);
        }

        // Check if user has already booked this car
        const existingBooking = await CarBooking.findOne({
            where: {
                user_id: user_id,
                car_id: car_id,
                booking_status: {
                    [Op.notIn]: ['cancel', 'completed'] // Exclude cancelled and completed bookings
                }
            }
        });

        if (existingBooking) {
            // Reuse existing booking: ensure there is a valid setup intent and return it
            let setupIntentToUse = null;

            if (existingBooking.setup_intent_id) {
                try {
                    setupIntentToUse = await StripeService.getSetupIntent(existingBooking.setup_intent_id);
                } catch (e) {
                    console.error('Failed to retrieve existing setup intent:', e);
                }
            }

            // If no setup intent found or it was canceled, create a fresh one
            if (!setupIntentToUse || setupIntentToUse.status === 'canceled') {
                try {
                    const newSetupIntent = await StripeService.createSetupIntent(existingBooking, user.stripe_customer_id);
                    await existingBooking.update({
                        setup_intent_id: newSetupIntent.id,
                        setup_intent_status: newSetupIntent.status
                    });
                    setupIntentToUse = newSetupIntent;
                } catch (stripeError) {
                    console.error('Error creating setup intent for existing booking:', stripeError);
                    return errorResponse(res, 'Failed to create setup intent. Please try again.', 500);
                }
            }

            // If card was already set up earlier, persist payment_method_id if missing
            if (setupIntentToUse.status === 'succeeded' && setupIntentToUse.payment_method && !existingBooking.payment_method_id) {
                try {
                    await existingBooking.update({ payment_method_id: setupIntentToUse.payment_method });
                } catch (e) {
                    console.error('Failed to persist payment_method_id from setup intent:', e);
                }
            }

            return successResponse(res, {
                message: 'Existing booking found. Continue with payment using the returned setup intent.',
                data: {
                    booking: existingBooking,
                    setup_intent: {
                        id: setupIntentToUse.id,
                        client_secret: setupIntentToUse.client_secret,
                        status: setupIntentToUse.status
                    }
                }
            }, 200);
        }

        // Get commission percentage
        const commissionConfig = await CommissionPercentage.findOne();
        const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

        // Parse calculated_price_json if it's a string, otherwise use it directly
        const calculatedPriceJson = typeof calculated_price_json === 'string'
            ? JSON.parse(calculated_price_json)
            : calculated_price_json;


        // Validate calculated_price_json structure
        if (!calculatedPriceJson || !calculatedPriceJson.rentalCharges) {
            return errorResponse(res, 'Invalid calculated_price_json structure. rentalCharges is required.', 400);
        }

        const rentalCharges = calculatedPriceJson.rentalCharges;
        const rentalTotalPrice = rentalCharges.find(item => item.key === 'totalPrice')?.value || 0;

        // Calculate commission from rental charges total price
        const commissionCalculation = StripeService.calculateCommission(rentalTotalPrice, commissionPercentage);

        // Create booking
        const booking = await CarBooking.create({
            car_id,
            user_id,
            pickup_datetime,
            drop_datetime,
            address_name,
            address_latitude,
            address_longitude,
            rental_price,
            security_deposit,
            payment_price,
            timezone,
            driving_license_no,
            status: status || 'pending',
            booking_status: booking_status || 'upcoming',
            calculated_price_json: calculated_price_json,
            commission_amount: commissionCalculation.commissionAmount,
            commission_percentage: commissionCalculation.commissionPercentage
        });

        // Create Stripe setup intent (single card input for all payments)
        let setupIntent = null;

        try {
            // console.log('Creating setup intent for booking:', booking.id);
            // console.log('User stripe customer ID:', user.stripe_customer_id);

            // Create single setup intent for saving payment method
            setupIntent = await StripeService.createSetupIntent(
                booking,
                user.stripe_customer_id
            );
            // console.log('Setup intent created:', setupIntent.id);

            // Update booking with setup intent details
            await booking.update({
                setup_intent_id: setupIntent.id,
                setup_intent_status: setupIntent.status
            });

        } catch (stripeError) {
            console.error('Error creating setup intent:', stripeError);
            // If setup intent creation fails, delete the booking
            await booking.destroy();
            return errorResponse(res, 'Failed to create setup intent. Please try again.', 500);
        }

        // Process public_ids if any
        if (Array.isArray(public_ids) && public_ids.length > 0) {
            // Find all matching unuploaded images by public_id and user
            const unuploadedImages = await UnuploadedImage.findAll({
                where: {
                    public_id: public_ids,
                    user_id: user_id
                }
            });

            // Only proceed if matching images are found
            if (unuploadedImages.length > 0) {
                const carBookingImageData = unuploadedImages.map(img => ({
                    carbooking_id: booking.id,
                    image: img.image,
                    public_id: img.public_id,
                    status: 'active'
                }));

                // Bulk insert images
                await CarBookingDocumentImage.bulkCreate(carBookingImageData);

                // Delete unuploaded images
                await UnuploadedImage.destroy({
                    where: {
                        public_id: public_ids,
                        user_id: user_id
                    }
                });
            }
        }

        // Update user's preference
        await User.update(
            { wants_to_rent_car: '1' },
            { where: { id: user_id } }
        );

        // const carOwner = await Car.findOne({
        //     where: { id: car_id },
        // });
        // let title = 'New Booking Request';
        // let body = `Your car ${carOwner.vehicle_name} (${carOwner.vehicle_number}) has been booked by a ${user_name}. Please review the booking details.`;
        // let action = "new_car_booking_request";

        // const deviceTokens = await DeviceToken.findAll({
        //     where: { user_id: carOwner.user_id },
        //     attributes: ['device_token'] // Select only the device_token column
        // });

        // // Extract the device_token values into an array
        // const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
        // // Sample notification data
        // const notification = {
        //     title: title,
        //     body: body,
        // };

        // const notificationData = {
        //     booking_id: booking.id,
        //     car_id: car_id,
        //     // timestamp: new Date().toISOString(),
        //     timestamp: moment().tz(user_timezone).format(),
        //     action: action
        // };

        // const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, carOwner.user_id);

        return successResponse(res, {
            message: 'Booking created successfully with setup intent',
            data: {
                booking: booking,
                setup_intent: {
                    id: setupIntent.id,
                    client_secret: setupIntent.client_secret,
                    status: setupIntent.status
                }
                // commission: {
                //     percentage: commissionCalculation.commissionPercentage,
                //     amount: commissionCalculation.commissionAmount,
                //     amount_after_commission: commissionCalculation.amountAfterCommission
                // }
            }
        }, 201);
    } catch (error) {
        console.error('Create booking error:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** My Booking Car List For Rent *****************/
async function getBookingsList(req, res) {
    try {
        const user_id = req.user.id;
        const { status } = req.query;

        // Optional: Validate input
        const validStatuses = ['pending', 'accept', 'reject'];
        if (status && !validStatuses.includes(status)) {
            errorResponse(res, 'Invalid status filter', 422);
        }

        const whereCondition = {};
        whereCondition.is_payment_done = '1';
        if (status) {
            if (status === 'accept') {
                whereCondition.status = 'accept';
                whereCondition.booking_status = { [Op.ne]: 'completed' };
                // Sequelize operator: Not Equal
            } else {
                whereCondition.status = status;
            }
        }
        // if (status) whereCondition.status = status;
        if (user_id) whereCondition.user_id = user_id;

        const bookings = await CarBooking.findAll({
            where: whereCondition,
            include: [
                {
                    model: Car,
                    attributes: ['id', 'vehicle_name', 'pricing'],
                    include: [
                        { model: CarImage, attributes: ['id', 'image', 'public_id', 'status'] },
                    ],
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        // Add extra fields to each booking
        const bookingsWithExtras = bookings.map(b => ({
            ...b.toJSON(),  // convert sequelize instance to plain object
            extension_drop_datetime: '',
            complete_drop_datetime: ''
        }));

        const data = {
            message: 'Car bookings fetched successfully',
            data: bookingsWithExtras
        };
        successResponse(res, data, 200);

    } catch (error) {
        console.error(error);
        errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Book Car For Rent *****************/
async function extensionRequest(req, res) {
    try {
        const user_id = req.user.id;
        const user_name = req.user.name;
        const user_timezone = req.user?.timezone || 'UTC';

        const { booking_id, extension_drop_datetime } = req.body;

        const carBooking = await CarBooking.findOne({
            where: { id: booking_id },
            include: [
                {
                    model: Car,
                    include: [
                        {
                            model: User,
                            attributes: ['id', 'stripe_customer_id']
                        }
                    ]
                }
            ]
        });

        if (!carBooking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        await CarBooking.update(
            { extension_drop_datetime, booking_status: 'extension', extension_status: 'pending' },
            { where: { id: booking_id } }
        );

        let title = 'Booking Extension Request';
        let body = `Your car ${carBooking.Car.vehicle_name} (${carBooking.Car.license_plate_no}) has an extension request from ${user_name}. Please review the booking extension details.`;
        let action = "booking_extension_request";

        const deviceTokens = await DeviceToken.findAll({
            where: { user_id: carBooking.Car.user_id },
            attributes: ['device_token'] // Select only the device_token column
        });

        // Extract the device_token values into an array
        const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
        // Sample notification data
        const notification = {
            title: title,
            body: body,
        };

        const notificationData = {
            booking_id,
            car_id: carBooking.car_id,
            // timestamp: new Date().toISOString(),
            timestamp: moment().tz(user_timezone).format(),
            action: action
        };

        const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, carBooking.Car.user_id);

        const data = {
            message: 'Extension Drop Datetime Added Successfully',
        };

        successResponse(res, data, 200);
    } catch (error) {
        console.error(error);
        errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Cancel My Car Booking *****************/
async function cancelMyBooking(req, res) {
    try {
        const user_id = req.user?.id;
        const booking_id = req.params.id;
        const user_timezone = req.user?.timezone || 'UTC';

        if (!booking_id) {
            return errorResponse(res, 'Booking ID is required', 400);
        }

        const carBooking = await CarBooking.findOne({
            where: {
                id: booking_id,
                user_id: user_id
            },
            include: [
                {
                    model: Car,
                    include: [
                        {
                            model: User,
                            attributes: ['id', 'stripe_customer_id', 'stripe_account_id']
                        }
                    ]
                }
            ]
        });

        if (!carBooking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        if (carBooking.booking_status === 'cancel') {
            return errorResponse(res, 'Booking is already cancelled', 422);
        }

        const cancelledIntents = [];
        const transferredPayments = [];

        // Handle advance rental payment intent - First capture, then transfer to car owner
        if (carBooking.advance_rental_payment_intent_id) {
            try {
                // Check if advance rental payment can be captured
                const eligibility = await StripeService.checkCaptureEligibility(carBooking.advance_rental_payment_intent_id);

                // Parse JSON string
                const calculatedPrice = JSON.parse(carBooking.calculated_price_json);
                // Access advanceRentalCharges
                const advanceRentalCharges = calculatedPrice.advanceRentalCharges;
                // Example: totalPrice from advanceRentalCharges
                const advanceTotal = advanceRentalCharges.find(item => item.key === "totalPrice")?.value;

                // Get commission percentage
                const commissionConfig = await CommissionPercentage.findOne();
                const commissionPercentage = commissionConfig ? parseFloat(commissionConfig.car_rental) : 5.0; // Default 5%

                // Calculate commission from rental charges total price
                const commissionCalculation = StripeService.calculateCommission(advanceTotal, commissionPercentage);

                if (eligibility.canCapture) {
                    // First capture the payment
                    const captured = await StripeService.capturePaymentIntent(carBooking.advance_rental_payment_intent_id);
                    await carBooking.update({ advance_rental_payment_status: captured.status });

                    // Then transfer to car owner
                    if (carBooking.Car.User.stripe_customer_id) {
                        try {
                            const transferAmount = captured.amount; // Amount in cents

                            await StripeService.transferToCarOwner(
                                transferAmount,
                                // carBooking.Car.User.stripe_customer_id,
                                carBooking.Car.User.stripe_account_id,
                                {
                                    booking_id: carBooking.id.toString(),
                                    transfer_type: 'advance_rental_cancellation',
                                    payment_intent_id: carBooking.advance_rental_payment_intent_id
                                },
                                {
                                    userId: carBooking.Car.user_id,
                                    transfer_type: 'advance_rental_cancellation',
                                    booking_type: 'CarBooking',
                                    bookingId: booking_id,
                                    metadata: {
                                        commission_percentage: commissionPercentage,
                                        original_amount: advanceTotal,
                                        commission_amount: commissionCalculation.commissionAmount,
                                        transfer_amount: commissionCalculation.amountAfterCommission
                                    }
                                }
                            );

                            transferredPayments.push('advance_rental');
                            console.log('Advance rental payment captured and transferred to car owner successfully');
                        } catch (transferError) {
                            console.error('Error transferring advance rental payment to car owner:', transferError);
                        }
                    }
                } else if (carBooking.advance_rental_payment_status === 'succeeded') {
                    // Payment already captured, just transfer to car owner
                    if (carBooking.Car.User.stripe_customer_id) {
                        try {
                            const paymentIntent = await StripeService.getPaymentIntent(carBooking.advance_rental_payment_intent_id);
                            const transferAmount = paymentIntent.amount; // Amount in cents

                            await StripeService.transferToCarOwner(
                                transferAmount,
                                // carBooking.Car.User.stripe_customer_id,
                                carBooking.Car.User.stripe_account_id,
                                {
                                    booking_id: carBooking.id.toString(),
                                    transfer_type: 'advance_rental_cancellation',
                                    payment_intent_id: carBooking.advance_rental_payment_intent_id
                                },
                                {
                                    userId: carBooking.Car.user_id,
                                    transfer_type: 'advance_rental_cancellation',
                                    booking_type: 'CarBooking',
                                    bookingId: booking_id,
                                    metadata: {
                                        commission_percentage: commissionPercentage,
                                        original_amount: advanceTotal,
                                        commission_amount: commissionCalculation.commissionAmount,
                                        transfer_amount: commissionCalculation.amountAfterCommission
                                    }
                                }
                            );

                            transferredPayments.push('advance_rental');
                            console.log('Advance rental payment transferred to car owner successfully');
                        } catch (transferError) {
                            console.error('Error transferring advance rental payment to car owner:', transferError);
                        }
                    }
                } else {

                    if (carBooking.status != 'accept') {
                        // Payment not ready for capture, cancel it
                        await StripeService.cancelPaymentIntent(carBooking.advance_rental_payment_intent_id);
                        await carBooking.update({ advance_rental_payment_status: 'canceled' });
                        cancelledIntents.push('advance_rental');
                    }
                }
            } catch (error) {
                console.error('Error handling advance rental payment intent:', error);
            }
        }

        // Cancel rental payment intent if exists
        if (carBooking.rental_payment_intent_id) {
            try {
                await StripeService.cancelPaymentIntent(carBooking.rental_payment_intent_id);
                await carBooking.update({ rental_payment_status: 'canceled' });
                cancelledIntents.push('rental');
            } catch (error) {
                console.error('Error canceling rental payment intent:', error);
            }
        }

        // Cancel security payment intent if exists
        if (carBooking.security_payment_intent_id) {
            try {
                await StripeService.cancelPaymentIntent(carBooking.security_payment_intent_id);
                await carBooking.update({ security_payment_status: 'canceled' });
                cancelledIntents.push('security');
            } catch (error) {
                console.error('Error canceling security payment intent:', error);
            }
        }

        await carBooking.update({ status: 'reject', booking_status: 'cancel' });

        let title = 'Booking Cancelled';
        let body = `Your booking request has been cancelled for ${carBooking.Car.vehicle_name} (${carBooking.Car.vehicle_number}) `;
        let action = "car_booking_cancelled_by_user";

        const deviceTokens = await DeviceToken.findAll({
            where: { user_id: carBooking.Car.user_id },
            attributes: ['device_token']
        });

        // Extract the device_token values into an array
        const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
        // Sample notification data
        const notification = {
            title: title,
            body: body,
        };

        const notificationData = {
            booking_id: booking_id,
            car_id: carBooking.car_id,
            booking_user_id: carBooking.user_id,
            // timestamp: new Date().toISOString(),
            timestamp: moment().tz(user_timezone).format(),
            action: action
        };

        const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, carBooking.Car.user_id);

        return successResponse(res, {
            message: 'Booking cancelled successfully',
            cancelled_payment_intents: cancelledIntents,
            transferred_payments: transferredPayments,
            details: {
                advance_rental_handled: cancelledIntents.includes('advance_rental') || transferredPayments.includes('advance_rental'),
                advance_rental_transferred: transferredPayments.includes('advance_rental'),
                advance_rental_cancelled: cancelledIntents.includes('advance_rental')
            }
        }, 200);

    } catch (error) {
        console.error('Error in cancelMyBooking:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Get Car Booking Details *****************/
async function getBookingDetails(req, res) {
    try {
        const booking_id = req.params.id;

        const booking = await CarBooking.findOne({
            where: { id: booking_id },
            include: [
                {
                    model: Car,
                    include: [
                        {
                            model: User, // Car owner
                            attributes: ['id', 'name', 'email', 'phone_no', 'profileimage', 'address']
                        },
                        {
                            model: CarImage,
                            attributes: ['id', 'image', 'public_id']
                        },
                        {
                            model: CarDocumentImage,
                            attributes: ['id', 'image', 'public_id']
                        },
                    ]
                }
            ]
        });

        if (!booking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        const data = {
            message: 'Booking details fetched successfully',
            booking
        };

        return successResponse(res, data, 200);
    } catch (error) {
        console.error(error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Get Booking History List *****************/
async function getBookingHistoryList(req, res) {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const { count, rows: bookings } = await CarBooking.findAndCountAll({
            where: {
                user_id: req.user.id,
                booking_status: 'completed'
            },
            order: [['createdAt', 'DESC']],
            limit,
            offset,
            include: [
                {
                    model: Car,
                    attributes: ['id', 'vehicle_name', 'vehicle_number', 'pricing'],
                    include: [
                        {
                            model: CarImage,
                            attributes: ['id', 'image'],
                            where: { status: 'active' },
                            required: false
                        }
                    ]
                }
            ]
        });

        return successResponse(res, {
            total: count,
            page,
            limit,
            totalPages: Math.ceil(count / limit),
            bookings,
        }, 200);
    } catch (error) {
        console.error('Error fetching booking history:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Mark My Car Rental Trip Is Complete *****************/
async function tripComplete(req, res) {
    try {
        const user_id = req.user.id;
        const { booking_id, complete_drop_datetime } = req.body;

        const carBooking = await CarBooking.findOne({ where: { id: booking_id, user_id } });

        if (!carBooking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        await carBooking.update({
            booking_status: 'pending_payment',
            complete_drop_datetime
        });

        return successResponse(res, {
            message: 'Trip completed successfully',
        }, 200);
    } catch (error) {
        console.error('Error in tripComplete:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/****** Check Availability with 2-Hour Buffer & Calculate Rental Prices *******/
async function checkAvailabilityAndCalculatePrice(req, res) {
    try {
        const { car_id, pickup_datetime, drop_datetime, timezone } = req.body;

        // Parse request pickup/drop with timezone
        const requestedPickup = moment.tz(pickup_datetime, timezone);
        const requestedDrop = moment.tz(drop_datetime, timezone);

        // Apply 2-hour buffer around existing bookings
        const existingBookings = await CarBooking.findAll({
            where: {
                car_id,
                status: 'accept'
            }
        });

        for (const booking of existingBookings) {
            const existingPickup = moment.tz(booking.pickup_datetime, timezone);

            // ✅ Use extension_drop_datetime if present, otherwise fallback to drop_datetime
            const dropDateStr = booking.extension_drop_datetime || booking.drop_datetime;
            const existingDrop = moment.tz(dropDateStr, timezone);

            //   const existingDrop = moment.tz(booking.drop_datetime, timezone);

            const bufferedStart = existingPickup.clone().subtract(12, 'hours');
            const bufferedEnd = existingDrop.clone().add(12, 'hours');

            const overlaps =
                requestedPickup.isBefore(bufferedEnd) && requestedDrop.isAfter(bufferedStart);

            if (overlaps) {
                // return successResponse(res, {
                //   available: false,
                //   message: "Car is not available — requires a 2-hour buffer before and after any booking."
                // }, 200);
                return successResponse(res, {
                    available: false,
                    message: "Car is not available — requires a 2-hour buffer before and after any booking.",
                    advanceRentalCharges: [],
                    rentalCharges: [],
                    securityDeposit: [],
                    totalPaymentPrice: 0
                }, 200);
            }
        }

        // Car is available — calculate rental prices
        const car = await Car.findByPk(car_id);
        if (!car) return errorResponse(res, 'Car not found', 404);

        const durationInHours = Math.ceil(moment.duration(requestedDrop.diff(requestedPickup)).asHours());
        if (durationInHours <= 0) return errorResponse(res, 'Invalid pickup and drop times', 400);

        const processingRate = 2.9 / 100;
        const fixedFee = 0.30;
        const taxRate = 5 / 100;

        const pricePerHour = parseFloat(car.pricing);
        const totalPrice = parseFloat((durationInHours * pricePerHour).toFixed(2));

        // Rental Charges
        // const platformTax = taxRate * totalPrice;
        // const platformBase = (processingRate * (totalPrice + platformTax)) + fixedFee;
        // const payLater = parseFloat((totalPrice + platformTax + platformBase).toFixed(2));

        const advanceBacePrice = 20 / 100 * totalPrice;
        const advancePlatformTax = taxRate * advanceBacePrice;
        const advancePlatformBase = (processingRate * (advanceBacePrice + advancePlatformTax)) + fixedFee;
        const advancePayLater = parseFloat((advanceBacePrice + advancePlatformTax + advancePlatformBase).toFixed(2));

        const pendingBacePrice = 80 / 100 * totalPrice;
        const pendingPlatformTax = taxRate * pendingBacePrice;
        const pendingPlatformBase = (processingRate * (pendingBacePrice + pendingPlatformTax)) + fixedFee;
        const pendingPayLater = parseFloat((pendingBacePrice + pendingPlatformTax + pendingPlatformBase).toFixed(2));

        // Security Charges
        const baseSecurity = 20 / 100 * totalPrice;
        const platformTaxSecurity = taxRate * baseSecurity;
        const platformBaseSecurity = (processingRate * (baseSecurity + platformTaxSecurity)) + fixedFee;
        const payNow = parseFloat((baseSecurity + platformTaxSecurity + platformBaseSecurity).toFixed(2));

        const totalPaymentPrice = parseFloat((advancePayLater + pendingPayLater + payNow).toFixed(2));

        return successResponse(res, {
            available: true,
            message: "Car is available for these dates.",
            advanceRentalCharges: [
                { key: 'price', value: advanceBacePrice },
                { key: 'taxes', value: advancePlatformTax },
                { key: 'platformFee', value: parseFloat(advancePlatformBase.toFixed(2)) },
                { key: 'totalPrice', value: advancePayLater }
            ],
            rentalCharges: [
                { key: 'price', value: pendingBacePrice },
                { key: 'taxes', value: pendingPlatformTax },
                { key: 'platformFee', value: parseFloat(pendingPlatformBase.toFixed(2)) },
                { key: 'totalPrice', value: pendingPayLater }
            ],
            securityDeposit: [
                { key: 'price', value: baseSecurity },
                { key: 'taxes', value: platformTaxSecurity },
                { key: 'platformFee', value: parseFloat(platformBaseSecurity.toFixed(2)) },
                { key: 'totalPrice', value: payNow }
            ],
            totalPaymentPrice
        }, 200);

    } catch (error) {
        console.error('Check and calculate rental error:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}

/***************** Confirm Setup Intent and Create Payment Intents *****************/
async function confirmSetupIntentAndCreatePayments(req, res) {
    try {
        const user_id = req.user.id;
        const user_name = req.user.name;
        const user_timezone = req.user?.timezone || 'UTC';
        const {
            booking_id,
            payment_method_id
        } = req.body;

        // Validate input
        if (!booking_id) {
            return errorResponse(res, 'Booking ID is required', 400);
        }

        // Get the booking
        const booking = await CarBooking.findOne({
            where: {
                id: booking_id,
                user_id: user_id
            }
        });

        if (!booking) {
            return errorResponse(res, 'Booking not found', 404);
        }

        // Get user data to check Stripe customer ID
        const user = await User.findByPk(user_id);
        if (!user || !user.stripe_customer_id) {
            return errorResponse(res, 'User Stripe account not found', 404);
        }

        // If all three payment intents already exist, return them (idempotent)
        if (booking.advance_rental_payment_intent_id && booking.rental_payment_intent_id && booking.security_payment_intent_id) {
            return successResponse(res, {
                message: 'Payment intents already created',
                data: {
                    booking: booking,
                    payment_method_id: booking.payment_method_id,
                    advance_rental_payment_intent: {
                        id: booking.advance_rental_payment_intent_id,
                        status: booking.advance_rental_payment_status
                    },
                    rental_payment_intent: {
                        id: booking.rental_payment_intent_id,
                        status: booking.rental_payment_status
                    },
                    security_payment_intent: {
                        id: booking.security_payment_intent_id,
                        status: booking.security_payment_status
                    }
                }
            }, 200);
        }

        // Check if setup intent exists
        if (!booking.setup_intent_id) {
            return errorResponse(res, 'No setup intent found for this booking', 400);
        }

        try {
            // Retrieve current setup intent status
            const currentSetupIntent = await StripeService.getSetupIntent(booking.setup_intent_id);

            let finalPaymentMethodId = booking.payment_method_id;

            if (currentSetupIntent.status === 'succeeded') {
                // Payment method already set up
                finalPaymentMethodId = finalPaymentMethodId || currentSetupIntent.payment_method;
                if (!finalPaymentMethodId && !payment_method_id) {
                    return errorResponse(res, 'Payment method not available. Please provide payment_method_id.', 400);
                }
            } else {
                // Need to confirm; require payment_method_id
                if (!payment_method_id) {
                    return errorResponse(res, 'payment_method_id is required to confirm card setup', 400);
                }

                const confirmedSetupIntent = await StripeService.confirmSetupIntent(
                    booking.setup_intent_id,
                    payment_method_id
                );

                if (confirmedSetupIntent.status !== 'succeeded') {
                    return errorResponse(res, 'Failed to confirm payment method. Please try again.', 400);
                }

                finalPaymentMethodId = confirmedSetupIntent.payment_method;

                // Persist setup status and payment method on booking
                await booking.update({
                    setup_intent_status: confirmedSetupIntent.status,
                    payment_method_id: finalPaymentMethodId
                });
            }

            // Create the actual payment intents if not already created
            const paymentIntents = await StripeService.createPaymentIntentsWithSavedMethod(
                booking,
                user.stripe_customer_id,
                finalPaymentMethodId
            );

            const carOwner = await Car.findOne({
                where: { id: booking.car_id },
            });
            let title = 'New Booking Request';
            let body = `Your car ${carOwner.vehicle_name} (${carOwner.vehicle_number}) has been booked by a ${user_name}. Please review the booking details.`;
            let action = "new_car_booking_request";

            const deviceTokens = await DeviceToken.findAll({
                where: { user_id: carOwner.user_id },
                attributes: ['device_token'] // Select only the device_token column
            });

            // Extract the device_token values into an array
            const deviceTokenArray = deviceTokens.map(dt => dt.device_token);
            // Sample notification data
            const notification = {
                title: title,
                body: body,
            };

            const notificationData = {
                booking_id: booking.id,
                car_id: booking.car_id,
                // timestamp: new Date().toISOString(),
                timestamp: moment().tz(user_timezone).format(),
                action: action
            };

            const notificationResult = await firebaseService.sendToMultipleDevices(deviceTokenArray, notification, notificationData, action, carOwner.user_id);

            // Update booking with payment intent details
            await booking.update({
                advance_rental_payment_intent_id: paymentIntents.advanceRentalPaymentIntent.id,
                rental_payment_intent_id: paymentIntents.rentalPaymentIntent.id,
                security_payment_intent_id: paymentIntents.securityPaymentIntent.id,
                advance_rental_payment_status: paymentIntents.advanceRentalPaymentIntent.status,
                rental_payment_status: paymentIntents.rentalPaymentIntent.status,
                security_payment_status: paymentIntents.securityPaymentIntent.status,
                payment_method_id: finalPaymentMethodId,
                is_payment_done: '1'
            });

            return successResponse(res, {
                message: 'Payment method confirmed and payment intents created successfully',
                data: {
                    booking: booking,
                    payment_method_id: finalPaymentMethodId,
                    advance_rental_payment_intent: {
                        id: paymentIntents.advanceRentalPaymentIntent.id,
                        amount: paymentIntents.advanceRentalPaymentIntent.amount,
                        status: paymentIntents.advanceRentalPaymentIntent.status
                    },
                    rental_payment_intent: {
                        id: paymentIntents.rentalPaymentIntent.id,
                        amount: paymentIntents.rentalPaymentIntent.amount,
                        status: paymentIntents.rentalPaymentIntent.status
                    },
                    security_payment_intent: {
                        id: paymentIntents.securityPaymentIntent.id,
                        amount: paymentIntents.securityPaymentIntent.amount,
                        status: paymentIntents.securityPaymentIntent.status
                    }
                }
            }, 200);

        } catch (stripeError) {
            console.error('Error confirming setup intent or creating payment intents:', stripeError);
            return errorResponse(res, 'Failed to process payment. Please try again.', 500);
        }

    } catch (error) {
        console.error('Confirm setup intent error:', error);
        return errorResponse(res, 'Internal server error', 500);
    }
}


module.exports = {
    getCarDetails,
    getAllCarList,
    getNearbyCars,
    createBooking,
    getBookingsList,
    extensionRequest,
    cancelMyBooking,
    getBookingDetails,
    getBookingHistoryList,
    tripComplete,
    checkAvailabilityAndCalculatePrice,
    confirmSetupIntentAndCreatePayments,
};
