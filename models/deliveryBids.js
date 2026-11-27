'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryBids extends Model {
    static associate(models) {
      // Association with User (delivery agent making the bid)
      DeliveryBids.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // In DeliveryBids.js
      DeliveryBids.belongsTo(models.DeliveryAgent, {
        foreignKey: 'user_id',   // DeliveryAgent.user_id maps to User.id
        targetKey: 'user_id',    // explicitly match user_id in DeliveryAgent
        as: 'deliveryAgentDetails',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with User (sender of the delivery request)
      DeliveryBids.belongsTo(models.User, {
        foreignKey: 'sender_id',
        as: 'sender',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with DeliverySender (the delivery request)
      DeliveryBids.belongsTo(models.DeliverySender, {
        foreignKey: 'delivery_sender_id',
        as: 'deliveryRequest',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });
    }
  }

  DeliveryBids.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      comment: 'ID of the delivery agent making the bid'
    },
    sender_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      comment: 'ID of the user who sent the delivery request'
    },
    delivery_sender_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'DeliverySenders',
        key: 'id'
      },
      comment: 'ID of the delivery request'
    },
    bid_amount: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Bid amount offered by the delivery agent'
    },
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'),
      defaultValue: 'pending',
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'DeliveryBids',
    tableName: 'DeliveryBids',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return DeliveryBids;
}; 