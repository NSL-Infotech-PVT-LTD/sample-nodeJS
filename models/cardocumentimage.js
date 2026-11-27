'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class CarDocumentImage extends Model {
    static associate(models) {
      CarDocumentImage.belongsTo(models.Car, { foreignKey: 'car_id' });
    }
  }

  CarDocumentImage.init({
    car_id: DataTypes.INTEGER,
    image: DataTypes.STRING,
    public_id: DataTypes.STRING,
    status: DataTypes.ENUM('active', 'inactive')
  }, {
    sequelize,
    modelName: 'CarDocumentImage',
  });

  return CarDocumentImage;
};
