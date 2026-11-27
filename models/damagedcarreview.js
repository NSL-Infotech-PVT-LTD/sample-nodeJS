'use strict';
module.exports = (sequelize, DataTypes) => {
  const DamagedCarReview = sequelize.define('DamagedCarReview', {
    user_from: DataTypes.INTEGER,
    user_to: DataTypes.INTEGER,
    car_booking_id: DataTypes.INTEGER,
    damage_review: DataTypes.STRING,
    status: DataTypes.ENUM('active', 'inactive')
  }, {});

  DamagedCarReview.associate = function(models) {
    DamagedCarReview.belongsTo(models.User, { foreignKey: 'user_from', as: 'reviewer' });
    DamagedCarReview.belongsTo(models.User, { foreignKey: 'user_to', as: 'reviewee' });
    DamagedCarReview.belongsTo(models.CarBooking, { foreignKey: 'car_booking_id' });
    DamagedCarReview.hasMany(models.DamagedCarImage, { foreignKey: 'damage_car_id' });
  };

  return DamagedCarReview;
};
