"use strict";

module.exports = (sequelize, DataTypes) => {
  const Configuration = sequelize.define(
    "Configuration",
    {
      terms_conditions: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      privacy_policies: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
      about_us: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
      },
    },
    {
      tableName: "Configurations",
      timestamps: true,
    }
  );

  return Configuration;
};
