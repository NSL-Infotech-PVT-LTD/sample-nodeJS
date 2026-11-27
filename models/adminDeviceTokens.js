'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class AdminDeviceToken extends Model {
    static associate(models) {
      
    }
  }

  AdminDeviceToken.init(
    {
      device_token: {
        type: DataTypes.TEXT('long'),
        allowNull: false,
        unique: true,
      },
    },
    {
      sequelize,
      modelName: 'AdminDeviceToken',
      tableName: 'AdminDeviceTokens', // 👈 matches the migration
      timestamps: true,
    }
  );

  return AdminDeviceToken;
};
