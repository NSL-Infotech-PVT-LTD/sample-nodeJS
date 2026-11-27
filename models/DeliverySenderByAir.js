'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliverySenderByAir extends Model {
    static associate(models) {
      DeliverySenderByAir.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      DeliverySenderByAir.belongsTo(models.DeliveryAgentByAir, {
        foreignKey: 'assigned_agent_flight_id',
        as: 'assignedAgentFlight',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });

      DeliverySenderByAir.hasMany(models.DeliveryBidsByAir, {
        foreignKey: 'delivery_sender_by_air_id',
        as: 'bids',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      DeliverySenderByAir.hasMany(models.DeliverSenderByAirPackageImage, {
        foreignKey: 'delivery_sender_by_air_id',
        as: 'packageImages',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

    }
  }

  DeliverySenderByAir.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    assigned_agent_flight_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    sender_name: DataTypes.STRING,
    sender_phone_no: DataTypes.STRING,
    sender_email_id: DataTypes.STRING,
    receiver_name: DataTypes.STRING,
    receiver_phone_no: DataTypes.STRING,
    receiver_email_id: DataTypes.STRING,
    package_weight: {
      type: DataTypes.STRING,
      comment: 'Package weight',
    },
    package_instructions: DataTypes.TEXT,
    offer_fare_amount: {
      type: DataTypes.STRING,
      comment: 'Offered fare amount in currency',
    },
    otp: DataTypes.STRING,
    setup_intent_created: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    setup_intent_status: DataTypes.ENUM(
      'requires_payment_method',
      'requires_confirmation',
      'requires_action',
      'processing',
      'succeeded',
      'canceled'
    ),
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    },
    booking_status: {
      type: DataTypes.ENUM('ongoing', 'upcoming',  'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'upcoming'
    },
    delivery_start_image: DataTypes.STRING,
    delivery_complete_image: DataTypes.STRING,
    payment_method_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
  }, {
    sequelize,
    modelName: 'DeliverySenderByAir',
    tableName: 'DeliverySenderByAir',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliverySenderByAir;
};
