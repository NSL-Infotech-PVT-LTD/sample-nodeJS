'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliveryPackageBasePrices', 'base_price_by_air', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Base price for delivery by air',
    });

    await queryInterface.addColumn('DeliveryPackageBasePrices', 'per_mile_by_air', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Per mile price for air delivery',
    });

    await queryInterface.addColumn('DeliveryPackageBasePrices', 'per_pound_by_air', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Per pound price for air delivery',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliveryPackageBasePrices', 'base_price_by_air');
    await queryInterface.removeColumn('DeliveryPackageBasePrices', 'per_mile_by_air');
    await queryInterface.removeColumn('DeliveryPackageBasePrices', 'per_pound_by_air');
  }
};
