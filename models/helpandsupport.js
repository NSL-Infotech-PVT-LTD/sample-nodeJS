'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class HelpAndSupport extends Model {
    static associate(models) {
      HelpAndSupport.belongsTo(models.User, {
        foreignKey: 'user_id',
        as: 'user',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  HelpAndSupport.init(
    {
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('pending', 'resolved', 'rejected','in_progress'),
        defaultValue: 'pending',
        allowNull: false
      }
    },
    {
      sequelize,
      modelName: 'HelpAndSupport',
      tableName: 'HelpAndSupports',
      timestamps: true,
    }
  );

  return HelpAndSupport;
};
