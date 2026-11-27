'use strict';
module.exports = (sequelize, DataTypes) => {
  const CarBooking = sequelize.define('CarBooking', {
    car_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    pickup_datetime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    drop_datetime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    extension_drop_datetime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    address_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    address_latitude: {
      type: DataTypes.STRING,
      allowNull: true
    },
    address_longitude: {
      type: DataTypes.STRING,
      allowNull: true
    },
    rental_price: {
      type: DataTypes.STRING,
      allowNull: true
    },
    security_deposit: {
      type: DataTypes.STRING,
      allowNull: true
    },
    payment_price: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('pending', 'accept', 'reject'),
      allowNull: false,
      defaultValue: 'pending'
    },
    booking_status: {
      type: DataTypes.ENUM('outgoing', 'upcoming', 'extension', 'penality', 'pending_payment', 'completed', 'cancel'),
      allowNull: false,
      defaultValue: 'upcoming'
    },
    is_complete: {
      type: DataTypes.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0'
    },
    is_refund: {
      type: DataTypes.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0'
    },
    timezone: {
      type: DataTypes.STRING,
      allowNull: true
    },
    driving_license_no: {
      type: DataTypes.STRING,
      allowNull: true
    },
    complete_drop_datetime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    calculated_price_json: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    // Payment intent fields
    rental_payment_intent_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for rental payment'
    },
    security_payment_intent_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for security deposit'
    },
    rental_payment_status: {
      type: DataTypes.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the rental payment intent'
    },
    security_payment_status: {
      type: DataTypes.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the security deposit payment intent'
    },
    advance_rental_payment_intent_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for advance rental payment'
    },
    advance_rental_payment_status: {
      type: DataTypes.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the advance rental payment intent'
    },
    // Setup intent fields
    setup_intent_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe setup intent ID for saving payment method'
    },
    setup_intent_status: {
      type: DataTypes.ENUM('requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'succeeded', 'canceled'),
      allowNull: true,
      defaultValue: 'requires_payment_method',
      comment: 'Status of the setup intent'
    },
    payment_method_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe payment method ID after setup intent confirmation'
    },
    commission_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Commission amount deducted from rental payment'
    },
    commission_percentage: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      comment: 'Commission percentage applied'
    },
    otp: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Otp for car booking verification'
    },
    extension_status: {
      type: DataTypes.ENUM('pending', 'accept', 'reject'),
      allowNull: false,
      defaultValue: 'pending',
      comment: 'Status of extension request: pending, accept, reject'
    },
    is_payment_done: {
      type: DataTypes.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0'
    },
  }, {});

  CarBooking.associate = function (models) {
    CarBooking.belongsTo(models.Car, { foreignKey: 'car_id' });
    CarBooking.belongsTo(models.User, { foreignKey: 'user_id' });
    CarBooking.hasMany(models.CarBookingDocumentImage, { foreignKey: 'carbooking_id' });
  };

  return CarBooking;
};