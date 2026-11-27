'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Cars', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      user_id: {
        type: Sequelize.INTEGER,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      vehicle_name: {
        type: Sequelize.STRING,
        allowNull: true
      },
      description: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_address: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_latitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_longitude: {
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
      license_plate_no: {
        type: Sequelize.STRING,
        allowNull: true
      },
      car_type: {
        type: Sequelize.INTEGER,
        references: {
          model: 'CarTypes',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      transmission_type: {
        type: Sequelize.ENUM('Manual', 'Automatic')
      },
      fuel_type: {
        type: Sequelize.ENUM('Petrol', 'Diesel', 'Electric', 'CNG')
      },
      seating_capacity: {
        type: Sequelize.STRING,
        allowNull: true
      },
      trunk_space: {
        type: Sequelize.STRING,
        allowNull: true
      },
      mileage: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pricing: {
        type: Sequelize.STRING,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending', 'waiting'),
        defaultValue: 'waiting'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('Cars');
  }
};
