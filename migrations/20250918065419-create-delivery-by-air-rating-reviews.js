'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('DeliveryByAirRatingReview', {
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
        comment: 'ID of the delivery agent (by air) receiving the rating/review'
      },
      agent_flight_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'DeliveryAgentByAir',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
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

    // Indexes
    await queryInterface.addIndex('DeliveryByAirRatingReview', ['user_from_id']);
    await queryInterface.addIndex('DeliveryByAirRatingReview', ['user_to_id']);
    await queryInterface.addIndex('DeliveryByAirRatingReview', ['status']);
    
    // Unique constraint to prevent duplicate reviews
    await queryInterface.addIndex('DeliveryByAirRatingReview', ['user_from_id', 'user_to_id'], {
      unique: true,
      name: 'unique_delivery_agent_by_air_review'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('DeliveryByAirRatingReview');
  }
};
