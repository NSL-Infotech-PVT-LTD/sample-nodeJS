'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliverySender extends Model {
    static associate(models) {
      // Association with User (sender)
      DeliverySender.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'sender',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with DeliveryAgent (optional - nullable)
      DeliverySender.belongsTo(models.DeliveryAgent, {
        foreignKey: 'assigned_agent_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      });

      // Association with DeliveryBids
      DeliverySender.hasMany(models.DeliveryBids, {
        foreignKey: 'delivery_sender_id',
        as: 'bids',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      // Association with DeliverySenderPackageImage
      DeliverySender.hasMany(models.DeliverySenderPackageImage, {
        foreignKey: 'delivery_sender_id',
        as: 'packageImages',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      // Association with DeliverAgentLocationTracking
      DeliverySender.hasMany(models.DeliverAgentLocationTracking, {
        foreignKey: 'delivery_sender_id',
        as: 'agentLocationTracking',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      });
    }
  }

  DeliverySender.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      }
    },
    assigned_agent_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'DeliveryAgents',
        key: 'id'
      }
    },
    pickup_from_address: {
      type: DataTypes.STRING,
      allowNull: true
    },
    pickup_from_latitude: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    pickup_from_longitude: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    pickup_phone_no: {
      type: DataTypes.STRING,
      allowNull: true
    },
    pickup_enter_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deliver_to_address: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deliver_to_latitude: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    deliver_to_longitude: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    deliver_phone_no: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deliver_enter_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    pickup_email_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deliver_email_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    package_weight: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Package weight'
    },
    package_instructions: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    offer_fare_amount: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Offered fare amount in currency'
    },
    otp: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    setup_intent_created: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    setup_intent_status: {
      type: DataTypes.ENUM('requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'succeeded', 'canceled'),
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'),
      defaultValue: 'pending',
      allowNull: false
    },
    delivery_start_image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    delivery_complete_image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    payment_method_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
  }, {
    sequelize,
    modelName: 'DeliverySender',
    tableName: 'DeliverySenders',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return DeliverySender;
}; 