'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliveryAgentFlightTickets', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      delivery_agent_by_air_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'DeliveryAgentByAir',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Reference to DeliveryAgentByAir table',
      },
      image: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Flight ticket image (URL or path)',
      },
      public_id: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Public ID for cloud storage reference',
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: true,
        defaultValue: 'active',
        comment: 'Status of the flight ticket',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('DeliveryAgentFlightTickets');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliveryAgentFlightTickets_status";');
  },
};
