'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class CommissionPercentage extends Model {
    static associate(models) {
      // define association here (if needed)
    }
  }
  CommissionPercentage.init({
    car_rental: {
      type: DataTypes.STRING,
      allowNull: true
    },
    package_delivery: {
      type: DataTypes.STRING,
      allowNull: true
    },
    package_delivery_by_air: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Commission percentage for package delivery by air'
    }
  }, {
    sequelize,
    modelName: 'CommissionPercentage',
  });
  return CommissionPercentage;
};
