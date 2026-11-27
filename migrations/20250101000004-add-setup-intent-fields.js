'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('CarBookings', 'setup_intent_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe setup intent ID for saving payment method'
    });

    await queryInterface.addColumn('CarBookings', 'setup_intent_status', {
      type: Sequelize.ENUM('requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'succeeded', 'canceled'),
      allowNull: true,
      defaultValue: 'requires_payment_method',
      comment: 'Status of the setup intent'
    });

    await queryInterface.addColumn('CarBookings', 'payment_method_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe payment method ID after setup intent confirmation'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('CarBookings', 'setup_intent_id');
    await queryInterface.removeColumn('CarBookings', 'setup_intent_status');
    await queryInterface.removeColumn('CarBookings', 'payment_method_id');
  }
};
