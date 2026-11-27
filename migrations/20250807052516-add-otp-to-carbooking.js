'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('CarBookings', 'otp', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Otp for car booking verification',
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('CarBookings', 'otp');
  }
};
