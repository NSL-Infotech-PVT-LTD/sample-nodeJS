'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeliveryAgentFlightTickets extends Model {
    static associate(models) {
      DeliveryAgentFlightTickets.belongsTo(models.DeliveryAgentByAir, {
        foreignKey: 'delivery_agent_by_air_id',
        as: 'deliveryAgentByAir',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  DeliveryAgentFlightTickets.init({
    delivery_agent_by_air_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'DeliveryAgentByAir',
        key: 'id',
      },
      comment: 'Reference to DeliveryAgentByAir table',
    },
    image: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    public_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      allowNull: true,
      defaultValue: 'active',
    },
  }, {
    sequelize,
    modelName: 'DeliveryAgentFlightTickets',
    tableName: 'DeliveryAgentFlightTickets',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return DeliveryAgentFlightTickets;
};
