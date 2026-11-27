'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeleteAccountReason extends Model {
    static associate(models) {
      DeleteAccountReason.hasMany(models.DeletedAccount, {
        foreignKey: 'delete_account_reason_id',
        as: 'deletedAccounts',
      });
    }
  }

  DeleteAccountReason.init(
    {
      reason: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active'
      },
    },
    {
      sequelize,
      modelName: 'DeleteAccountReason',
      tableName: 'DeleteAccountReasons',
      timestamps: true,
    }
  );

  return DeleteAccountReason;
};
