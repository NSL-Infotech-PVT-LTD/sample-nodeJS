'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliverySenderByAir', 'payment_method_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stripe or other provider payment method id'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliverySenderByAir', 'payment_method_id');
  }
};
