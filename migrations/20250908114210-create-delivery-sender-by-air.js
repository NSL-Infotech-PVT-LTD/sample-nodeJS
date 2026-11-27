'use strict';

module.exports = {
  up: async (queryInterface, DataTypes) => {
    // Create ENUM types first
    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_DeliverySenderByAir_status" AS ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);
    
    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_DeliverySenderByAir_booking_status" AS ENUM('ongoing', 'upcoming', 'completed', 'cancelled');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryInterface.createTable('DeliverySenderByAir', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: DataTypes.INTEGER,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      assigned_agent_flight_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: 'DeliveryAgentByAir',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      sender_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      sender_phone_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      sender_email_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      receiver_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      receiver_phone_no: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      receiver_email_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      package_weight: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Package weight',
      },
      package_instructions: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      offer_fare_amount: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Offered fare amount in currency',
      },
      otp: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      setup_intent_created: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      setup_intent_status: {
        type: DataTypes.ENUM(
          'requires_payment_method',
          'requires_confirmation',
          'requires_action',
          'processing',
          'succeeded',
          'canceled'
        ),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      booking_status: {
        type: DataTypes.ENUM('ongoing', 'upcoming',  'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'upcoming'
      },
      delivery_start_image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      delivery_complete_image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      created_at: {
        allowNull: false,
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        allowNull: false,
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('DeliverySenderByAir');
    
    // Drop ENUM types
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliverySenderByAir_status"');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_DeliverySenderByAir_booking_status"');
  },
};
