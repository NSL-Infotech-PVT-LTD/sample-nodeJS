'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'is_agent_online', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0',
      comment: 'Agent online status: 0 = offline, 1 = online'
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'is_agent_online');
  }
};
