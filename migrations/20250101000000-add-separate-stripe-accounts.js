'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'car_listing_stripe_account_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for car listing payments'
    });

    await queryInterface.addColumn('Users', 'car_listing_stripe_account_status', {
      type: Sequelize.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the car listing Stripe Connect account'
    });

    await queryInterface.addColumn('Users', 'carrier_delivery_stripe_account_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for carrier delivery payments'
    });

    await queryInterface.addColumn('Users', 'carrier_delivery_stripe_account_status', {
      type: Sequelize.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the carrier delivery Stripe Connect account'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'car_listing_stripe_account_id');
    await queryInterface.removeColumn('Users', 'car_listing_stripe_account_status');
    await queryInterface.removeColumn('Users', 'carrier_delivery_stripe_account_id');
    await queryInterface.removeColumn('Users', 'carrier_delivery_stripe_account_status');
  }
}; 