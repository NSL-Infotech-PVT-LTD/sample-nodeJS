'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliverSenderByAirPackageImage', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      delivery_sender_by_air_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'DeliverySenderByAir',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      image: {
        type: Sequelize.STRING,
        allowNull: false
      },
      public_id: {
        type: Sequelize.STRING,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliverSenderByAirPackageImage');
    
    // Clean up ENUM type in PostgreSQL (skip if MySQL)
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliverSenderByAirPackageImage_status";');
  }
};
