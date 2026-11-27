'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('CommissionPercentages', 'package_delivery_by_air', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Commission percentage for package delivery by air',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('CommissionPercentages', 'package_delivery_by_air');
  }
};
