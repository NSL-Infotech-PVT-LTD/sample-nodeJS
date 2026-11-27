'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CarType extends Model {
    static associate(models) {
      // define association here if needed
    }
  }

  CarType.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
      package_weight: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      is_for_delivery: {
        type: DataTypes.ENUM('0', '1'),
        allowNull: false,
        defaultValue: '0',
      },
      is_for_rental: {
        type: DataTypes.ENUM('0', '1'),
        allowNull: false,
        defaultValue: '0',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP'),
      },
    },
    {
      sequelize,
      modelName: 'CarType',
      tableName: 'CarTypes',
    }
  );

  return CarType;
};
