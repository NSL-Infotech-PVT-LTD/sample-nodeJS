'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliveryAgentMultipleFlights', 'departure_from_latitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn('DeliveryAgentMultipleFlights', 'departure_from_longitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn('DeliveryAgentMultipleFlights', 'arrival_at_latitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn('DeliveryAgentMultipleFlights', 'arrival_at_longitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliveryAgentMultipleFlights', 'departure_from_latitude');
    await queryInterface.removeColumn('DeliveryAgentMultipleFlights', 'departure_from_longitude');
    await queryInterface.removeColumn('DeliveryAgentMultipleFlights', 'arrival_at_latitude');
    await queryInterface.removeColumn('DeliveryAgentMultipleFlights', 'arrival_at_longitude');
  },
};
