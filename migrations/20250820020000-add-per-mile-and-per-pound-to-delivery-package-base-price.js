'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliveryPackageBasePrices', 'per_mile', {
      type: Sequelize.STRING,
      allowNull: true
    });
    await queryInterface.addColumn('DeliveryPackageBasePrices', 'per_pound', {
      type: Sequelize.STRING,
      allowNull: true
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliveryPackageBasePrices', 'per_pound');
    await queryInterface.removeColumn('DeliveryPackageBasePrices', 'per_mile');
  }
};


