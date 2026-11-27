'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {

    // Add 'address' column (cannot enforce order in PostgreSQL)
    await queryInterface.addColumn('Users', 'address', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'User address (intended to come after gender)',
    });

    await queryInterface.addColumn('Users', 'wants_to_rent_car', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });

    await queryInterface.addColumn('Users', 'wants_to_list_car', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });

    await queryInterface.addColumn('Users', 'wants_to_deliver_package', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });

    await queryInterface.addColumn('Users', 'wants_to_send_package', {
      type: Sequelize.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('Users', 'address');
    await queryInterface.removeColumn('Users', 'wants_to_rent_car');
    await queryInterface.removeColumn('Users', 'wants_to_list_car');
    await queryInterface.removeColumn('Users', 'wants_to_deliver_package');
    await queryInterface.removeColumn('Users', 'wants_to_send_package');

    // Clean ENUM types if needed (Postgres-specific)
    if (queryInterface.sequelize.options.dialect === 'postgres') {
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "enum_Users_wants_to_rent_car";`);
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "enum_Users_wants_to_list_car";`);
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "enum_Users_wants_to_deliver_package";`);
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "enum_Users_wants_to_send_package";`);
    }
  }
};
