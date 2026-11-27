'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('Users', 'socket_id', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Stores the user\'s socket connection ID',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('Users', 'socket_id');
  },
};
