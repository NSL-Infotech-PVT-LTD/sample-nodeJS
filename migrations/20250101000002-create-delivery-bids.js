'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliveryBids', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the delivery agent making the bid'
      },
      sender_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the user who sent the delivery request'
      },
      delivery_sender_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'DeliverySenders',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'ID of the delivery request'
      },
      bid_amount: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Bid amount offered by the delivery agent'
      },
      status: {
        type: Sequelize.ENUM('pending', 'accepted', 'in_progress', 'completed', 'cancelled'),
        defaultValue: 'pending',
        allowNull: false
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    // Add indexes for better query performance
    await queryInterface.addIndex('DeliveryBids', ['user_id']);
    await queryInterface.addIndex('DeliveryBids', ['sender_id']);
    await queryInterface.addIndex('DeliveryBids', ['delivery_sender_id']);
    await queryInterface.addIndex('DeliveryBids', ['status']);
    await queryInterface.addIndex('DeliveryBids', ['created_at']);
    
    // Add unique constraint to prevent multiple bids from same agent on same delivery request
    await queryInterface.addIndex('DeliveryBids', ['user_id', 'delivery_sender_id'], {
      unique: true,
      name: 'unique_agent_delivery_bid'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliveryBids');
  }
}; 