'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('CarBookings', 'advance_rental_payment_intent_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe payment intent ID for advance rental payment'
    });

    await queryInterface.addColumn('CarBookings', 'advance_rental_payment_status', {
      type: Sequelize.ENUM('pending', 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'canceled', 'succeeded'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the advance rental payment intent'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarBookings', 'advance_rental_payment_intent_id');
    await queryInterface.removeColumn('CarBookings', 'advance_rental_payment_status');
  }
};