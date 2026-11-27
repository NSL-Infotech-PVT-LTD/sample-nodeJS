'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'stripe_account_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for receiving payments'
    });

    await queryInterface.addColumn('Users', 'stripe_customer_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe customer ID for making payments'
    });

    await queryInterface.addColumn('Users', 'stripe_account_status', {
      type: Sequelize.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the Stripe Connect account'
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'stripe_account_id');
    await queryInterface.removeColumn('Users', 'stripe_customer_id');
    await queryInterface.removeColumn('Users', 'stripe_account_status');
  }
};
