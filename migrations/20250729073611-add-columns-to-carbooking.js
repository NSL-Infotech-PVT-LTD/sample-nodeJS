'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('CarBookings', 'is_complete', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0'
    });
    await queryInterface.addColumn('CarBookings', 'is_refund', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0'
    });
    await queryInterface.addColumn('CarBookings', 'timezone', {
      type: Sequelize.STRING,
      allowNull: true
    });
    await queryInterface.addColumn('CarBookings', 'driving_license_no', {
      type: Sequelize.STRING,
      allowNull: true
    });
    await queryInterface.addColumn('CarBookings', 'complete_drop_datetime', {
      type: Sequelize.STRING,
      allowNull: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarBookings', 'is_complete');
    await queryInterface.removeColumn('CarBookings', 'is_refund');
    await queryInterface.removeColumn('CarBookings', 'timezone');
    await queryInterface.removeColumn('CarBookings', 'complete_drop_datetime');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_CarBookings_is_complete";'); // cleanup enum type
  }
};
