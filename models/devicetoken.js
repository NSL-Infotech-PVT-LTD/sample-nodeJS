'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeviceToken extends Model {
    static associate(models) {
      // Define the association with the 'User' model
      DeviceToken.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user', // Alias for accessing the related user
      });
    }
  }

  DeviceToken.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'Users', // Refers to the 'users' table
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    device_type: {
        type: DataTypes.ENUM('web', 'ios', 'android'),
        allowNull: false
    },
    device_token: {
        type: DataTypes.TEXT('long'),
        allowNull: false
    },
  }, {
    sequelize,
    modelName: 'DeviceToken',
    tableName: 'userdevice', // Ensure this matches the migration table name
  });

  return DeviceToken;
};
