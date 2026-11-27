'use strict';
module.exports = (sequelize, DataTypes) => {
  const DamagedCarImage = sequelize.define('DamagedCarImage', {
    damage_car_id: DataTypes.INTEGER,
    image: DataTypes.STRING,
    public_id: DataTypes.STRING,
    status: DataTypes.ENUM('active', 'inactive')
  }, {});

  DamagedCarImage.associate = function(models) {
    DamagedCarImage.belongsTo(models.DamagedCarReview, { foreignKey: 'damage_car_id' });
  };

  return DamagedCarImage;
};
