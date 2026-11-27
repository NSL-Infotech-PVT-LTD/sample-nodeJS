'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('CarOwnerRatingReviews', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      user_from_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the user giving the rating/review'
      },
      user_to_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the car owner receiving the rating/review'
      },
      car_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Cars',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the car being rated/reviewed'
      },
      rating: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Rating stored as string'
      },
      review: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Text review/comment'
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        defaultValue: 'active',
        allowNull: false,
        comment: 'Status of the rating/review'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // Add indexes for better query performance
    await queryInterface.addIndex('CarOwnerRatingReviews', ['user_from_id']);
    await queryInterface.addIndex('CarOwnerRatingReviews', ['user_to_id']);
    await queryInterface.addIndex('CarOwnerRatingReviews', ['car_id']);
    await queryInterface.addIndex('CarOwnerRatingReviews', ['status']);
    
    // Add unique constraint to prevent duplicate reviews from same user for same car owner and car
    await queryInterface.addIndex('CarOwnerRatingReviews', ['user_from_id', 'user_to_id', 'car_id'], {
      unique: true,
      name: 'unique_car_owner_review'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('CarOwnerRatingReviews');
  }
};
