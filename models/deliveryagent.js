'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class DeliveryAgent extends Model {
    static associate(models) {
      // Association with User (delivery agent)
      DeliveryAgent.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      DeliveryAgent.belongsTo(models.CarType, {
        foreignKey: 'car_type',
        as: 'carType',
      });
      DeliveryAgent.hasMany(models.DeliveryAgentVehicleImage, {
        foreignKey: 'delivery_agent_id',
        as: 'vehicleImages',
      });
      DeliveryAgent.hasMany(models.DeliveryAgentVehicleDocumentImage, {
        foreignKey: 'delivery_agent_id',
        as: 'vehicleDocumentImages'
      });
      DeliveryAgent.hasMany(models.DeliverySender, {
        foreignKey: 'assigned_agent_id',
        as: 'deliveryRequests',
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      });

      // Association with DeliverAgentLocationTracking
      DeliveryAgent.hasMany(models.DeliverAgentLocationTracking, {
        foreignKey: 'delivery_agent_id',
        as: 'locationTracking',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      });
    }
  }
  DeliveryAgent.init(
    {
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        comment: 'ID of the user who is the delivery agent'
      },
      car_type: DataTypes.INTEGER,
      vehicle_name: DataTypes.STRING,
      vehicle_number: DataTypes.STRING,
      model_year: DataTypes.STRING,
      package_weight: DataTypes.STRING,
      govt_id_type: DataTypes.STRING,
      govt_id_number: DataTypes.STRING,
      govt_id_front_image: DataTypes.STRING,
      govt_id_back_image: DataTypes.STRING,
      is_govt_id_same: DataTypes.ENUM('0', '1'),
      status: DataTypes.ENUM('active', 'inactive', 'pending', 'waiting', 'document_uploaded'),
      current_latitude: {
        type: DataTypes.STRING,
        allowNull: true
      },
      current_longitude: {
        type: DataTypes.STRING,
        allowNull: true
      },
      is_on_delivery: {
        type: DataTypes.ENUM('0', '1'),
        allowNull: true,
        defaultValue: '0'
      }
    },
    {
      sequelize,
      modelName: 'DeliveryAgent',
      tableName: 'DeliveryAgents',
    }
  );
  return DeliveryAgent;
};
