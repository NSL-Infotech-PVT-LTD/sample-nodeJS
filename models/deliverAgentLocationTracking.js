'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliverAgentLocationTracking extends Model {
    static associate(models) {
      // Association with DeliveryAgent
      DeliverAgentLocationTracking.belongsTo(models.DeliveryAgent, {
        foreignKey: 'delivery_agent_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with DeliverySender
      DeliverAgentLocationTracking.belongsTo(models.DeliverySender, {
        foreignKey: 'delivery_sender_id',
        as: 'deliverySender',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });
    }
  }

  DeliverAgentLocationTracking.init({
    delivery_agent_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'DeliveryAgents',
        key: 'id'
      },
      comment: 'ID of the delivery agent being tracked'
    },
    delivery_sender_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'DeliverySenders',
        key: 'id'
      },
      comment: 'ID of the delivery sender for this tracking session'
    },
    latitude: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Current latitude of the delivery agent'
    },
    longitude: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Current longitude of the delivery agent'
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active',
      comment: 'Status of the location tracking (active/inactive)'
    },
    location_type: {
      type: DataTypes.ENUM('pickup', 'drop'),
      allowNull: false,
      defaultValue: 'pickup',
      comment: 'Type of location - pickup or drop'
    },
  }, {
    sequelize,
    modelName: 'DeliverAgentLocationTracking',
    tableName: 'DeliverAgentLocationTracking',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return DeliverAgentLocationTracking;
};
