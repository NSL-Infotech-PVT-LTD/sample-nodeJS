'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'timezone', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'User timezone (e.g., America/New_York)',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'timezone');
  }
};
