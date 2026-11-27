'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('DeliveryAgentByAir', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
        comment: 'Reference to Users table',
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
      passport_number: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Passport number',
      },
      passport_image_front: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Front side passport image (URL or path)',
      },
      passport_image_back: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Back side passport image (URL or path)',
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending', 'draft', 'ticket_uploaded'),
        allowNull: true,
        defaultValue: 'pending',
        comment: 'Status of delivery agent by air',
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
    await queryInterface.dropTable('DeliveryAgentByAir');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliveryAgentByAir_is_govt_id_same";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliveryAgentByAir_status";');
  },
};
