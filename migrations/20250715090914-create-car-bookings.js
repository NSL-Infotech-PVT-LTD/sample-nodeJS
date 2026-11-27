'use strict';
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('CarBookings', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      car_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'Cars',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      pickup_datetime: {
        type: Sequelize.STRING,
        allowNull: true
      },
      drop_datetime: {
        type: Sequelize.STRING,
        allowNull: true
      },
      extension_drop_datetime: {
        type: Sequelize.STRING,
        allowNull: true
      },
      address_name: {
        type: Sequelize.STRING,
        allowNull: true
      },
      address_latitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      address_longitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      rental_price: {
        type: Sequelize.STRING,
        allowNull: true
      },
      security_deposit: {
        type: Sequelize.STRING,
        allowNull: false
      },
      payment_price: {
        type: Sequelize.STRING,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('pending', 'accept', 'reject'),
        allowNull: false,
        defaultValue: 'pending'
      },
      booking_status: {
        type: Sequelize.ENUM('outgoing', 'upcoming', 'extension', 'penality', 'pending_payment', 'completed', 'cancel'),
        allowNull: false,
        defaultValue: 'upcoming'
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
  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('CarBookings');
  }
};
