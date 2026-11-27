'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('CarBookings', 'extension_status', {
      type: Sequelize.ENUM('pending', 'accept', 'reject'),
      allowNull: false,
      defaultValue: 'pending',
      comment: 'Status of extension request: pending, accept, reject'
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarBookings', 'extension_status');
  }
};
