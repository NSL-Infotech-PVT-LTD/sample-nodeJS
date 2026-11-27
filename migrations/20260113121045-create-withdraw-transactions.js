'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('withdraw_transactions', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },

      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users', // your User tableName is 'Users'
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      bank_account_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'BankAccounts',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      amount: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'Withdraw amount in cents',
      },

      attachment: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Uploaded file/image URL or path',
      },

      description: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Withdraw request description',
      },

      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected', 'completed'),
        allowNull: false,
        defaultValue: 'pending',
      },

      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    await queryInterface.addIndex('withdraw_transactions', ['user_id']);
    await queryInterface.addIndex('withdraw_transactions', ['bank_account_id']);
    await queryInterface.addIndex('withdraw_transactions', ['status']);
    await queryInterface.addIndex('withdraw_transactions', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('withdraw_transactions');
  },
};
