'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class CarImage extends Model {
    static associate(models) {
      CarImage.belongsTo(models.Car, { foreignKey: 'car_id' });
    }
  }

  CarImage.init({
    car_id: DataTypes.INTEGER,
    image: DataTypes.STRING,
    public_id: DataTypes.STRING,
    status: DataTypes.ENUM('active', 'inactive')
  }, {
    sequelize,
    modelName: 'CarImage',
  });

  return CarImage;
};