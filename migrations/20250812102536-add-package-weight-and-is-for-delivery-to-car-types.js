'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('CarTypes', 'package_weight', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('CarTypes', 'is_for_delivery', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarTypes', 'package_weight');

    await queryInterface.removeColumn('CarTypes', 'is_for_delivery');

    // Clean up ENUM type in PostgreSQL (skip if MySQL)
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_CarTypes_is_for_delivery";');
  }
};
