'use strict';
module.exports = (sequelize, DataTypes) => {
  const CarBookingDocumentImage = sequelize.define('CarBookingDocumentImage', {
    carbooking_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    public_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: true
    }
  }, {});

  CarBookingDocumentImage.associate = function(models) {
    CarBookingDocumentImage.belongsTo(models.CarBooking, {
      foreignKey: 'carbooking_id',
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE'
    });
  };

  return CarBookingDocumentImage;
};
