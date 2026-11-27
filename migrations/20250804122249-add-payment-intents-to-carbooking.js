'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('CarBookings', 'rental_payment_intent_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for rental payment'
    });

    await queryInterface.addColumn('CarBookings', 'security_payment_intent_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for security deposit'
    });

    await queryInterface.addColumn('CarBookings', 'rental_payment_status', {
      type: Sequelize.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the rental payment intent'
    });

    await queryInterface.addColumn('CarBookings', 'security_payment_status', {
      type: Sequelize.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the security deposit payment intent'
    });

    await queryInterface.addColumn('CarBookings', 'commission_amount', {
      type: Sequelize.DECIMAL(10, 2),
      allowNull: true,
      comment: 'Commission amount deducted from rental payment'
    });

    await queryInterface.addColumn('CarBookings', 'commission_percentage', {
      type: Sequelize.DECIMAL(5, 2),
      allowNull: true,
      comment: 'Commission percentage applied'
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarBookings', 'rental_payment_intent_id');
    await queryInterface.removeColumn('CarBookings', 'security_payment_intent_id');
    await queryInterface.removeColumn('CarBookings', 'rental_payment_status');
    await queryInterface.removeColumn('CarBookings', 'security_payment_status');
    await queryInterface.removeColumn('CarBookings', 'commission_amount');
    await queryInterface.removeColumn('CarBookings', 'commission_percentage');
  }
};
