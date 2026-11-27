'use strict';
const { Model } = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class DeliverySenderPackageImage extends Model {
    static associate(models) {
      DeliverySenderPackageImage.belongsTo(models.DeliverySender, {
        foreignKey: 'delivery_sender_id',
        as: 'deliverySender',
      });
    }
  }
  DeliverySenderPackageImage.init(
    {
      delivery_sender_id: DataTypes.INTEGER,
      image: DataTypes.STRING,
      public_id: DataTypes.STRING,
      status: DataTypes.ENUM('active', 'inactive'),
    },
    {
      sequelize,
      modelName: 'DeliverySenderPackageImage',
      tableName: 'DeliverySenderPackageImages',
    }
  );
  return DeliverySenderPackageImage;
};

