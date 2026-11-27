'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryBidsByAir extends Model {
    static associate(models) {
      DeliveryBidsByAir.belongsTo(models.DeliverySenderByAir, {
        foreignKey: 'delivery_sender_by_air_id',
        as: 'deliverySender',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      DeliveryBidsByAir.belongsTo(models.DeliveryAgentByAir, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliveryBidsByAir.init({
    delivery_sender_by_air_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    delivery_agent_by_air_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    bid_amount: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    },
  }, {
    sequelize,
    modelName: 'DeliveryBidsByAir',
    tableName: 'DeliveryBidsByAir',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliveryBidsByAir;
};
