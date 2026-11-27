'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class BankAccount extends Model {
    static associate(models) {
      BankAccount.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  BankAccount.init(
    {
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      country: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      bank_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      account_holder_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      account_number: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      iban: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      swift_bic: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      routing_code: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      bank_address: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      is_default: {
        type: DataTypes.ENUM('0', '1'),
        allowNull: false,
        defaultValue: '0',
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
    },
    {
      sequelize,
      modelName: 'BankAccount',
      tableName: 'BankAccounts',
      paranoid: true,        // remove if you don't want soft delete
      deletedAt: 'deletedAt',
    }
  );

  return BankAccount;
};
