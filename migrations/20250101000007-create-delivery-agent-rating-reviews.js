'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('DeliveryAgentRatingReviews', {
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
        comment: 'ID of the delivery agent receiving the rating/review'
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
    await queryInterface.addIndex('DeliveryAgentRatingReviews', ['user_from_id']);
    await queryInterface.addIndex('DeliveryAgentRatingReviews', ['user_to_id']);
    await queryInterface.addIndex('DeliveryAgentRatingReviews', ['status']);
    
    // Add unique constraint to prevent duplicate reviews from same user for same delivery agent
    await queryInterface.addIndex('DeliveryAgentRatingReviews', ['user_from_id', 'user_to_id'], {
      unique: true,
      name: 'unique_delivery_agent_review'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('DeliveryAgentRatingReviews');
  }
};
