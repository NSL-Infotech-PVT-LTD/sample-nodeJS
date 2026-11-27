'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliverSenderByAirPackageImage extends Model {
    static associate(models) {
      DeliverSenderByAirPackageImage.belongsTo(models.DeliverySenderByAir, {
        foreignKey: 'delivery_sender_by_air_id',
        as: 'deliverySenderByAir',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliverSenderByAirPackageImage.init({
    delivery_sender_by_air_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    image: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    public_id: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active',
    },
  }, {
    sequelize,
    modelName: 'DeliverSenderByAirPackageImage',
    tableName: 'DeliverSenderByAirPackageImage',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliverSenderByAirPackageImage;
};
