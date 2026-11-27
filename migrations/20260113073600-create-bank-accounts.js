'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('BankAccounts', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },

      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users', // must match your User tableName
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      country: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      bank_name: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      account_holder_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      account_number: {
        type: Sequelize.STRING,
        allowNull: false,
      },

      iban: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      swift_bic: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      routing_code: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      bank_address: {
        type: Sequelize.STRING,
        allowNull: true,
      },

      // optional flags
      is_default: {
        type: Sequelize.ENUM('0', '1'),
        allowNull: false,
        defaultValue: '0',
      },

      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },

      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },

      // if you want soft delete for bank accounts too:
      deletedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    // Helpful index for lookups
    await queryInterface.addIndex('BankAccounts', ['user_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('BankAccounts');
  },
};
