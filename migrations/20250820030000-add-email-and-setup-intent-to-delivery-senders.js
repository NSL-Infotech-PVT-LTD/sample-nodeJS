'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('DeliverySenders', 'pickup_email_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Email ID for the pickup contact'
    });

    await queryInterface.addColumn('DeliverySenders', 'deliver_email_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Email ID for the delivery contact'
    });

    await queryInterface.addColumn('DeliverySenders', 'setup_intent_created', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Whether a Stripe SetupIntent has been created for this delivery request'
    });

    await queryInterface.addColumn('DeliverySenders', 'setup_intent_status', {
      type: Sequelize.ENUM(
        'requires_payment_method',
        'requires_confirmation',
        'requires_action',
        'processing',
        'succeeded',
        'canceled'
      ),
      allowNull: true,
      comment: 'Status of the Stripe SetupIntent if created'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('DeliverySenders', 'pickup_email_id');
    await queryInterface.removeColumn('DeliverySenders', 'deliver_email_id');
    await queryInterface.removeColumn('DeliverySenders', 'setup_intent_created');
    await queryInterface.removeColumn('DeliverySenders', 'setup_intent_status');
  }
};


