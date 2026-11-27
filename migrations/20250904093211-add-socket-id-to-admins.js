'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Admins', 'socket_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stores admin socket connection ID',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Admins', 'socket_id');
  }
};
