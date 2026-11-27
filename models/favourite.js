'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Favourite extends Model {
    static associate(models) {
      Favourite.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      Favourite.belongsTo(models.Car, {
        foreignKey: 'car_id',
        as: 'car',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  Favourite.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    car_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active',
    },
  }, {
    sequelize,
    modelName: 'Favourite',
    tableName: 'Favourites',
  });

  return Favourite;
};
