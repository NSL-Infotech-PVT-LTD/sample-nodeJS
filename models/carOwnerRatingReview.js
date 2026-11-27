'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CarOwnerRatingReview extends Model {
    static associate(models) {
      // Association with User who is giving the rating/review
      CarOwnerRatingReview.belongsTo(models.User, {
        foreignKey: 'user_from_id',
        as: 'userFrom',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with User who is receiving the rating/review (car owner)
      CarOwnerRatingReview.belongsTo(models.User, {
        foreignKey: 'user_to_id',
        as: 'userTo',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });

      // Association with Car being rated/reviewed
      CarOwnerRatingReview.belongsTo(models.Car, {
        foreignKey: 'car_id',
        as: 'car',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      });
    }
  }

  CarOwnerRatingReview.init({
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
      comment: 'ID of the car owner receiving the rating/review'
    },
    car_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Cars',
        key: 'id'
      },
      comment: 'ID of the car being rated/reviewed'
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
    modelName: 'CarOwnerRatingReview',
    tableName: 'CarOwnerRatingReviews',
    indexes: [
      {
        fields: ['user_from_id']
      },
      {
        fields: ['user_to_id']
      },
      {
        fields: ['car_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['user_from_id', 'user_to_id', 'car_id'],
        unique: true,
        name: 'unique_car_owner_review'
      }
    ]
  });

  return CarOwnerRatingReview;
};
