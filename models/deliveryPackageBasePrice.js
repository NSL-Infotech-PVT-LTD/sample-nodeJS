'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class DeliveryPackageBasePrice extends Model {
    static associate(models) {
      // define association here (if needed)
    }
  }
  DeliveryPackageBasePrice.init({
    base_price: {
      type: DataTypes.STRING,
      allowNull: false
    },
    per_mile: {
      type: DataTypes.STRING,
      allowNull: true
    },
    per_pound: {
      type: DataTypes.STRING,
      allowNull: true
    },
    base_price_by_air: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Base price for delivery by air'
    },
    per_mile_by_air: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Per mile price for air delivery'
    },
    per_pound_by_air: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Per pound price for air delivery'
    }
  }, {
    sequelize,
    modelName: 'DeliveryPackageBasePrice',
  });
  return DeliveryPackageBasePrice;
};


