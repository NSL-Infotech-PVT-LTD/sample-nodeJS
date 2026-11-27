'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliverySenders', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      assigned_agent_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'DeliveryAgents',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      pickup_from_address: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_from_latitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_from_longitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_phone_no: {
        type: Sequelize.STRING,
        allowNull: true
      },
      pickup_enter_name: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deliver_to_address: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deliver_to_latitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deliver_to_longitude: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deliver_phone_no: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deliver_enter_name: {
        type: Sequelize.STRING,
        allowNull: true
      },
      package_weight: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Package weight'
      },
      package_instructions: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      offer_fare_amount: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Offered fare amount in currency'
      },
      otp: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'accepted', 'in_progress', 'completed', 'cancelled'),
        defaultValue: 'pending',
        allowNull: false
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    // Add indexes for better query performance
    try {
      await queryInterface.addIndex('DeliverySenders', ['user_id']);
    } catch (error) {
      console.log('Index on user_id already exists');
    }
    
    try {
      await queryInterface.addIndex('DeliverySenders', ['assigned_agent_id']);
    } catch (error) {
      console.log('Index on assigned_agent_id already exists');
    }
    
    try {
      await queryInterface.addIndex('DeliverySenders', ['status']);
    } catch (error) {
      console.log('Index on status already exists');
    }
    
    try {
      await queryInterface.addIndex('DeliverySenders', ['created_at']);
    } catch (error) {
      console.log('Index on created_at already exists');
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliverySenders');
  }
}; 