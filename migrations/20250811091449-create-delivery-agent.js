'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    // First, create the enum type for status
    await queryInterface.sequelize.query(`
      CREATE TYPE "enum_DeliveryAgents_status" AS ENUM ('active', 'inactive', 'pending', 'waiting');
    `);
    
    await queryInterface.createTable('DeliveryAgents', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      car_type: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'CarTypes',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      vehicle_name: {
        type: Sequelize.STRING,
        allowNull: true
      },
      vehicle_number: {
        type: Sequelize.STRING,
        allowNull: true
      },
      model_year: {
        type: Sequelize.STRING,
        allowNull: true
      },
      package_weight: {
        type: Sequelize.STRING,
        allowNull: true
      },
      govt_id_type: {
        type: Sequelize.STRING,
        allowNull: true
      },
      govt_id_number: {
        type: Sequelize.STRING,
        allowNull: true
      },
      govt_id_front_image: {
        type: Sequelize.STRING,
        allowNull: true
      },
      govt_id_back_image: {
        type: Sequelize.STRING,
        allowNull: true
      },
      is_govt_id_same: {
        type: Sequelize.ENUM('0', '1'),
        defaultValue: '0',
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending', 'waiting'),
        defaultValue: 'waiting',
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliveryAgents');
    // Drop the enum type as well
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS "enum_DeliveryAgents_status";
    `);
  }
};
