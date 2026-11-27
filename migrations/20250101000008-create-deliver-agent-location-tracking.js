'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliverAgentLocationTracking', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      delivery_agent_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'DeliveryAgents',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      delivery_sender_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'DeliverySenders',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      latitude: {
        type: Sequelize.STRING,
        allowNull: false
      },
      longitude: {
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
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      }
    });

    // Add indexes for better performance
    await queryInterface.addIndex('DeliverAgentLocationTracking', ['delivery_agent_id']);
    await queryInterface.addIndex('DeliverAgentLocationTracking', ['delivery_sender_id']);
    await queryInterface.addIndex('DeliverAgentLocationTracking', ['status']);
    await queryInterface.addIndex('DeliverAgentLocationTracking', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliverAgentLocationTracking');
  }
};
