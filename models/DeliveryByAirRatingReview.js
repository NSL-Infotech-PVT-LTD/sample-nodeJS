'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class   DeliveryByAirRatingReview extends Model {
    static associate(models) {
      // Association: Review given by a user
      DeliveryByAirRatingReview.belongsTo(models.User, {
        foreignKey: 'user_from_id',
        as: 'reviewer',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      // Association: Review received by delivery agent (by air)
      DeliveryByAirRatingReview.belongsTo(models.User, {
        foreignKey: 'user_to_id',
        as: 'deliveryAgentByAir',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      // Link to specific flight of DeliveryAgentByAir
      DeliveryByAirRatingReview.belongsTo(models.DeliveryAgentByAir, {
        foreignKey: 'agent_flight_id',
        as: 'flight',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliveryByAirRatingReview.init({
    user_from_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    user_to_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    agent_flight_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    rating: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    review: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      defaultValue: 'active',
      allowNull: false,
    },
  }, {
    sequelize,
    modelName: 'DeliveryByAirRatingReview',
    tableName: 'DeliveryByAirRatingReview',
  });

  return DeliveryByAirRatingReview;
};
