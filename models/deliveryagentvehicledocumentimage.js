'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentVehicleDocumentImage extends Model {
    static associate(models) {
      DeliveryAgentVehicleDocumentImage.belongsTo(models.DeliveryAgent, {
        foreignKey: 'delivery_agent_id',
        as: 'deliveryAgent'
      });
    }
  }

  DeliveryAgentVehicleDocumentImage.init(
    {
      delivery_agent_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: 'DeliveryAgents',
          key: 'id'
        }
      },
      image: {
        type: DataTypes.STRING,
        allowNull: true
      },
      public_id: {
        type: DataTypes.STRING,
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'DeliveryAgentVehicleDocumentImage',
      tableName: 'DeliveryAgentVehicleDocumentImages'
    }
  );

  return DeliveryAgentVehicleDocumentImage;
};
