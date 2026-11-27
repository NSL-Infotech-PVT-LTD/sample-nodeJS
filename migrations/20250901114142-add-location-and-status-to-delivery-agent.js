'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliveryAgents', 'current_latitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('DeliveryAgents', 'current_longitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('DeliveryAgents', 'is_on_delivery', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: true,
      defaultValue: '0',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliveryAgents', 'current_latitude');
    await queryInterface.removeColumn('DeliveryAgents', 'current_longitude');
    await queryInterface.removeColumn('DeliveryAgents', 'is_on_delivery');

    // Remove ENUM type explicitly (important for Postgres)
    if (queryInterface.sequelize.getDialect() === 'postgres') {
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliveryAgents_is_on_delivery";');
    }
  }
};
