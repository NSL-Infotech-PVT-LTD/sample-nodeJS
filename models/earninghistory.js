'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class EarningHistory extends Model {
    static associate(models) {
      EarningHistory.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
      });

      // Polymorphic-style booking reference (no constraints)
      EarningHistory.belongsTo(models.CarBooking, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'carBooking',
      });

      EarningHistory.belongsTo(models.DeliverySender, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'deliverySender',
      });

      EarningHistory.belongsTo(models.DeliverySenderByAir, {
        foreignKey: 'booking_id',
        constraints: false,
        as: 'deliverySenderByAir',
      });
    }
  }

  EarningHistory.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Users', // match your table name
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      booking_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      booking_type: {
        type: DataTypes.ENUM('CarBooking', 'DeliverySender', 'DeliverySenderByAir'),
        allowNull: true,
      },

      amount: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Gross earning amount in cents',
      },

      currency: {
        type: DataTypes.STRING(3),
        allowNull: true,
        defaultValue: 'usd',
      },

      status: {
        type: DataTypes.ENUM('pending', 'paid', 'failed', 'reversed', 'canceled'),
        allowNull: false,
        defaultValue: 'pending',
      },

      earning_type: {
        type: DataTypes.ENUM(
          'car_rental',
          'car_listing',
          'carrier_delivery',
          'delivery_payment',
          'delivery_payment_by_air',
          'damage_penalty',
          'commission',
          'refund',
          'other',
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
        defaultValue: 'other',
      },

      request_json: {
        type: DataTypes.JSON,
        allowNull: true,
      },

      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'EarningHistory',
      tableName: 'earning_histories',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      indexes: [
        { fields: ['user_id'] },
        { fields: ['status'] },
        { fields: ['earning_type'] },
        { fields: ['booking_id'] },
        { fields: ['booking_type'] },
        { fields: ['created_at'] },
      ],
    }
  );

  return EarningHistory;
};
