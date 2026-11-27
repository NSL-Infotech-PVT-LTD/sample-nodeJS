'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeletedAccount extends Model {
    static associate(models) {
      DeletedAccount.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
      });

      DeletedAccount.belongsTo(models.DeleteAccountReason, {
        foreignKey: 'delete_account_reason_id',
        as: 'deleteReason',
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      });

    }
  }

  DeletedAccount.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    delete_account_reason_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    reason: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      defaultValue: 'active'
    },
  }, {
    sequelize,
    modelName: 'DeletedAccount',
    tableName: 'DeletedAccounts',
  });

  return DeletedAccount;
};
