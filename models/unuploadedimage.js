'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class UnuploadedImage extends Model {
    static associate(models) {
      UnuploadedImage.belongsTo(models.User, {
        foreignKey: 'user_id',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  UnuploadedImage.init({
    user_id: DataTypes.INTEGER,
    image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    public_id: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'UnuploadedImage',
  });

  return UnuploadedImage;
};
