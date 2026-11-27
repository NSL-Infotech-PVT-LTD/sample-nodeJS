'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Users', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      name: {
        type: Sequelize.STRING
      },
      email: {
        type: Sequelize.STRING
      },
      password: {
        type: Sequelize.STRING
      },
      profileimage: {
        allowNull: true,
        defaultValue: null,
        type: Sequelize.STRING
      },
      phone_no: {
        allowNull: true,
        defaultValue: null,
        type: Sequelize.STRING
      },
      otp: {
        allowNull: true,
        defaultValue: null,
        type: Sequelize.STRING
      },
      otp_expire: {
        allowNull: true,
        defaultValue: null,
        type: Sequelize.DATE,
      },
      is_verified: {
        type: Sequelize.ENUM,
        values: ['0', '1'],
        allowNull: false,
        defaultValue: '0',
      },
      is_agree: {
        type: Sequelize.ENUM,
        values: ['0', '1'],
        allowNull: false,
        defaultValue: '0',
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Users');
  }
};