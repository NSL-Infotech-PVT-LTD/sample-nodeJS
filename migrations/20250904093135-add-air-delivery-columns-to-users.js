'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'wants_to_deliver_package_by_air', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });
    await queryInterface.addColumn('Users', 'wants_to_send_package_by_air', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'wants_to_deliver_package_by_air');
    await queryInterface.removeColumn('Users', 'wants_to_send_package_by_air');

    // drop ENUM types explicitly (important in PostgreSQL)
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_Users_wants_to_deliver_package_by_air";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_Users_wants_to_send_package_by_air";');
  }
};
