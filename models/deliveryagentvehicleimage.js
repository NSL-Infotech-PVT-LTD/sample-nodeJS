'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentVehicleImage extends Model {
    static associate(models) {
      DeliveryAgentVehicleImage.belongsTo(models.DeliveryAgent, {
        foreignKey: 'delivery_agent_id',
        as: 'deliveryAgent',
      });
    }
  }
  DeliveryAgentVehicleImage.init(
    {
      delivery_agent_id: DataTypes.INTEGER,
      image: DataTypes.STRING,
      public_id: DataTypes.STRING,
      status: DataTypes.ENUM('active', 'inactive'),
    },
    {
      sequelize,
      modelName: 'DeliveryAgentVehicleImage',
      tableName: 'DeliveryAgentVehicleImages',
    }
  );
  return DeliveryAgentVehicleImage;
};
