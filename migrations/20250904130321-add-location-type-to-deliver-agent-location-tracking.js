'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliverAgentLocationTracking', 'location_type', {
      type: Sequelize.ENUM('pickup', 'drop'),
      allowNull: false,
      defaultValue: 'pickup',
      comment: 'Type of location - pickup or drop',
    });
  },

  async down(queryInterface, Sequelize) {
    // First remove the column
    await queryInterface.removeColumn('DeliverAgentLocationTracking', 'location_type');

    // Then drop the ENUM type (needed for Postgres, safe for others too)
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliverAgentLocationTracking_location_type";');
  },
};
