'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Car extends Model {
    static associate(models) {
      Car.belongsTo(models.User, { foreignKey: 'user_id' });
      Car.belongsTo(models.CarType, { foreignKey: 'car_type' });
      Car.hasMany(models.CarImage, { foreignKey: 'car_id' });
      Car.hasMany(models.CarDocumentImage, { foreignKey: 'car_id' });
      Car.hasMany(models.Favourite, {
        foreignKey: 'car_id',
        as: 'favourites',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      Car.hasMany(models.CarOwnerRatingReview, {
        foreignKey: 'car_id',
        as: 'ratingReviews',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  Car.init({
    user_id: DataTypes.INTEGER,
    vehicle_name: DataTypes.STRING,
    description: DataTypes.STRING,
    pickup_address: DataTypes.STRING,
    pickup_latitude: DataTypes.STRING,
    pickup_longitude: DataTypes.STRING,
    vehicle_number: DataTypes.STRING,
    model_year: DataTypes.STRING,
    license_plate_no: DataTypes.STRING,
    car_type: DataTypes.INTEGER,
    transmission_type: DataTypes.ENUM('Manual', 'Automatic'),
    fuel_type: DataTypes.ENUM('Petrol', 'Diesel', 'Electric', 'CNG'),
    seating_capacity: DataTypes.STRING,
    trunk_space: DataTypes.STRING,
    mileage: DataTypes.STRING,
    pricing: DataTypes.STRING,
    status: DataTypes.ENUM('active', 'inactive', 'pending', 'waiting')
  }, {
    sequelize,
    modelName: 'Car',
  });

  return Car;
};
