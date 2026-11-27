'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('earning_histories', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },

      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      // Polymorphic booking reference
      booking_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      booking_type: {
        type: Sequelize.ENUM('CarBooking', 'DeliverySender', 'DeliverySenderByAir'),
        allowNull: true,
      },

      // Ledger fields
      amount: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'Gross earning amount in cents',
      },
      
      currency: {
        type: Sequelize.STRING(3),
        allowNull: true,
        defaultValue: 'usd',
      },

      status: {
        type: Sequelize.ENUM('pending', 'paid', 'failed', 'reversed', 'canceled'),
        allowNull: false,
        defaultValue: 'pending',
      },

      earning_type: {
        type: Sequelize.ENUM(
          'car_rental',
          'car_listing',
          'carrier_delivery',
          'delivery_payment',
          'delivery_payment_by_air',
          'damage_penalty',
          'commission',
          'refund',
          'other',
          'rental_damage_penalty',
          'security_damage_penalty',
          'advance_rental_completion',
          'rental_completion',
          'advance_rental_cancellation',
          'advance_rental_trip_start',
          'rental_trip_start',
          'delivery_by_air_payment',
          'rental_payment'
        ),
        allowNull: false,
        defaultValue: 'other',
        comment: 'Type of earning entry',
      },

      // Store stripe request/response snapshots if you want
      request_json: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Optional request JSON (stripe or internal)',
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Additional metadata',
      },

      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    await queryInterface.addIndex('earning_histories', ['user_id']);
    await queryInterface.addIndex('earning_histories', ['status']);
    await queryInterface.addIndex('earning_histories', ['earning_type']);
    await queryInterface.addIndex('earning_histories', ['booking_id']);
    await queryInterface.addIndex('earning_histories', ['booking_type']);
    await queryInterface.addIndex('earning_histories', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('earning_histories');
  },
};
