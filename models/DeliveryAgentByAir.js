'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentByAir extends Model {
    static associate(models) {
      DeliveryAgentByAir.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      // Relation with Multiple Flights
      DeliveryAgentByAir.hasMany(models.DeliveryAgentMultipleFlights, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'multipleFlights',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      DeliveryAgentByAir.hasMany(models.DeliveryAgentFlightTickets, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'flightTickets',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      DeliveryAgentByAir.hasMany(models.DeliveryBidsByAir, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'bids',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
      
      DeliveryAgentByAir.hasMany(models.DeliveryByAirRatingReview, {
        foreignKey: 'agent_flight_id',
        as: 'reviews',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliveryAgentByAir.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'Users',
        key: 'id',
      },
      comment: 'Reference to Users table',
    },
    departure_from: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    departure_date: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    departure_time: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    arrival_at: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    arrival_date: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    arrival_time: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    passport_number: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    passport_image_front: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    passport_image_back: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'pending', 'draft', 'ticket_uploaded'),
      allowNull: true,
      defaultValue: 'pending',
    },
    departure_from_latitude: DataTypes.STRING,
    departure_from_longitude: DataTypes.STRING,
    arrival_at_latitude: DataTypes.STRING,
    arrival_at_longitude: DataTypes.STRING,
  }, {
    sequelize,
    modelName: 'DeliveryAgentByAir',
    tableName: 'DeliveryAgentByAir',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliveryAgentByAir;
};
