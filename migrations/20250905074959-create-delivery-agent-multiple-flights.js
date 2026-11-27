'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliveryAgentMultipleFlights', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      delivery_agent_by_air_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'DeliveryAgentByAir',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Reference to DeliveryAgentByAir table',
      },
      departure_from: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Departure location',
      },
      departure_date: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Departure date',
      },
      departure_time: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Departure time',
      },
      arrival_at: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Arrival location',
      },
      arrival_date: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Arrival date',
      },
      arrival_time: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Arrival time',
      },
      airline_name: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Airline name',
      },
      flight_number: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Flight number',
      },
      booking_reference: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'PNR / Booking reference',
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending', 'draft', 'ticket_uploaded'),
        allowNull: true,
        defaultValue: 'pending',
        comment: 'Status of the flight',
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
    await queryInterface.dropTable('DeliveryAgentMultipleFlights');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliveryAgentMultipleFlights_status";');
  },
};
