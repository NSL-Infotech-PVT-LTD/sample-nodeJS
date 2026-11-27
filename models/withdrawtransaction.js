'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class WithdrawTransaction extends Model {
    static associate(models) {
      WithdrawTransaction.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
      });

      WithdrawTransaction.belongsTo(models.BankAccount, {
        foreignKey: 'bank_account_id',
        as: 'bankAccount',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  WithdrawTransaction.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      bank_account_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      amount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: 'Withdraw amount in cents',
      },

      attachment: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Uploaded file/image URL or path',
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Withdraw request description',
      },

      status: {
        type: DataTypes.ENUM('pending', 'approved', 'rejected', 'completed'),
        allowNull: false,
        defaultValue: 'pending',
      },
    },
    {
      sequelize,
      modelName: 'WithdrawTransaction',
      tableName: 'withdraw_transactions',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      indexes: [
        { fields: ['user_id'] },
        { fields: ['bank_account_id'] },
        { fields: ['status'] },
        { fields: ['created_at'] },
      ],
    }
  );

  return WithdrawTransaction;
};
