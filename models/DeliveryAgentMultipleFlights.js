'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentMultipleFlights extends Model {
    static associate(models) {
      DeliveryAgentMultipleFlights.belongsTo(models.DeliveryAgentByAir, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'deliveryAgentByAir',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliveryAgentMultipleFlights.init({
    delivery_agent_by_air_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'DeliveryAgentByAir',
        key: 'id',
      },
      comment: 'Reference to DeliveryAgentByAir table',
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
    airline_name: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    flight_number: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    booking_reference: {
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
    modelName: 'DeliveryAgentMultipleFlights',
    tableName: 'DeliveryAgentMultipleFlights',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliveryAgentMultipleFlights;
};
