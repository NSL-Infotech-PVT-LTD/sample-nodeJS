'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class StripeTransfer extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // Define associations here
      StripeTransfer.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user'
      });
      
      // Polymorphic-style associations on booking_id
      StripeTransfer.belongsTo(models.CarBooking, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'carBooking'
      });

      StripeTransfer.belongsTo(models.DeliverySender, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'deliverySender'
      });

      StripeTransfer.belongsTo(models.DeliverySenderByAir, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'deliverySenderByAir'
      });
    }
  }
  
  StripeTransfer.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    transfer_id: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'Stripe transfer ID'
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    amount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'Transfer amount in cents'
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'usd'
    },
    destination_account_id: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Destination Stripe account ID'
    },
    status: {
      type: DataTypes.ENUM('pending', 'in_transit', 'paid', 'failed', 'canceled'),
      allowNull: false,
      defaultValue: 'pending'
    },
    transfer_type: {
      type: DataTypes.ENUM(
        'car_listing',
        'carrier_delivery', 
        'commission',
        'refund',
        'delivery_payment',
        'delivery_payment_by_air',
        'rental_damage_penalty',
        'security_damage_penalty',
        'advance_rental_completion',
        'rental_completion',
        'advance_rental_cancellation',
        'advance_rental_trip_start',
        'rental_trip_start',
        'delivery_by_air_payment',
        'rental_payment'
      ),
      allowNull: false,
      comment: 'Type of transfer'
    },
    booking_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      // Important: Do not add a DB-level reference here since booking_id is used polymorphically
    },
    booking_type: {
      type: DataTypes.ENUM('CarBooking', 'DeliverySender', 'DeliverySenderByAir'),
      allowNull: true,
      comment: 'Polymorphic discriminator for booking_id target model'
    },
    payment_intent_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Related payment intent ID'
    },
    request_json: {
      type: DataTypes.JSON,
      allowNull: false,
      comment: 'Complete request JSON sent to Stripe'
    },
    response_json: {
      type: DataTypes.JSON,
      allowNull: false,
      comment: 'Complete response JSON from Stripe'
    },
    error_message: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Error message if transfer failed'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Additional metadata for the transfer'
    }
  }, {
    sequelize,
    modelName: 'StripeTransfer',
    tableName: 'stripe_transfers',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['user_id']
      },
      {
        fields: ['transfer_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['transfer_type']
      },
      {
        fields: ['booking_id']
      },
      {
        fields: ['booking_type']
      },
      {
        fields: ['created_at']
      }
    ]
  });
  
  return StripeTransfer;
};
 