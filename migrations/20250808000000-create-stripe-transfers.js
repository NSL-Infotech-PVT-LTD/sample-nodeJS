'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stripe_transfers', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      transfer_id: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        comment: 'Stripe transfer ID'
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      amount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'Transfer amount in cents'
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'usd'
      },
      destination_account_id: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Destination Stripe account ID'
      },
      status: {
        type: Sequelize.ENUM('pending', 'in_transit', 'paid', 'failed', 'canceled'),
        allowNull: false,
        defaultValue: 'pending'
      },
      transfer_type: {
        type: Sequelize.ENUM('car_listing', 'carrier_delivery', 'commission', 'refund'),
        allowNull: false,
        comment: 'Type of transfer'
      },
      booking_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'CarBookings',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      payment_intent_id: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Related payment intent ID'
      },
      request_json: {
        type: Sequelize.JSON,
        allowNull: false,
        comment: 'Complete request JSON sent to Stripe'
      },
      response_json: {
        type: Sequelize.JSON,
        allowNull: false,
        comment: 'Complete response JSON from Stripe'
      },
      error_message: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Error message if transfer failed'
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Additional metadata for the transfer'
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('NOW()')
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('NOW()')
      }
    });

    // Add indexes for better performance
    await queryInterface.addIndex('stripe_transfers', ['user_id']);
    await queryInterface.addIndex('stripe_transfers', ['transfer_id']);
    await queryInterface.addIndex('stripe_transfers', ['status']);
    await queryInterface.addIndex('stripe_transfers', ['transfer_type']);
    await queryInterface.addIndex('stripe_transfers', ['booking_id']);
    await queryInterface.addIndex('stripe_transfers', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('stripe_transfers');
  }
}; 