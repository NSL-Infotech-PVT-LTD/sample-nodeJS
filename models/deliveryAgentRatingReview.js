'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentRatingReview extends Model {
    static associate(models) {
      // Association with User who is giving the rating/review
      DeliveryAgentRatingReview.belongsTo(models.User, {
        foreignKey: 'user_from_id',
        as: 'userFrom',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with User who is receiving the rating/review (delivery agent)
      DeliveryAgentRatingReview.belongsTo(models.User, {
        foreignKey: 'user_to_id',
        as: 'userTo',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // ✅ New association with DeliveryAgent
      DeliveryAgentRatingReview.belongsTo(models.DeliveryAgent, {
        foreignKey: 'delivery_agent_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });
    }
  }

  DeliveryAgentRatingReview.init({
    user_from_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      comment: 'ID of the user giving the rating/review'
    },
    user_to_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      comment: 'ID of the delivery agent receiving the rating/review'
    },
    delivery_agent_id: {   // ✅ new column
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'DeliveryAgents',
        key: 'id'
      },
      comment: 'ID of the delivery agent linked to this rating/review'
    },
    rating: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Rating stored as string'
    },
    review: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Text review/comment'
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      defaultValue: 'active',
      allowNull: false,
      comment: 'Status of the rating/review'
    }
  }, {
    sequelize,
    modelName: 'DeliveryAgentRatingReview',
    tableName: 'DeliveryAgentRatingReviews',
    indexes: [
      {
        fields: ['user_from_id']
      },
      {
        fields: ['user_to_id']
      },
      {
        fields: ['delivery_agent_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['user_from_id', 'user_to_id'],
        unique: true,
        name: 'unique_delivery_agent_review'
      }
    ]
  });

  return DeliveryAgentRatingReview;
};
