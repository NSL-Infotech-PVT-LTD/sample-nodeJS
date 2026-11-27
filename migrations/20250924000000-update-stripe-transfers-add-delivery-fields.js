'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // First, we need to update the transfer_type ENUM to include all the new types
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'delivery_payment';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'rental_damage_penalty';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'security_damage_penalty';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'advance_rental_completion';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'rental_completion';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'advance_rental_cancellation';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'advance_rental_trip_start';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'rental_trip_start';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'delivery_by_air_payment';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'delivery_payment_by_air';
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE IF NOT EXISTS 'rental_payment';
    `);

    // Consolidation: remove delivery-specific columns if they exist, and rely on booking_id only
    await queryInterface.sequelize.query(`
      ALTER TABLE stripe_transfers
      DROP COLUMN IF EXISTS delivery_sender_id,
      DROP COLUMN IF EXISTS delivery_sender_by_air_id;
    `);

    // Drop FK constraint on booking_id if it exists, to allow polymorphic use
    await queryInterface.sequelize.query(`
      ALTER TABLE stripe_transfers DROP CONSTRAINT IF EXISTS stripe_transfers_booking_id_fkey;
    `);

    // Ensure an index exists on booking_id for lookups
    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_stripe_transfers_booking_id ON stripe_transfers (booking_id);
    `);

    // Add booking_type column as a discriminator for polymorphic booking_id (only if not exists)
    const table = await queryInterface.describeTable('stripe_transfers');
    if (!table.booking_type) {
      await queryInterface.addColumn('stripe_transfers', 'booking_type', {
        type: Sequelize.ENUM('CarBooking', 'DeliverySender', 'DeliverySenderByAir'),
        allowNull: true,
        comment: 'Polymorphic discriminator for booking_id target model'
      });
      // Optional: index on booking_type for faster filtering
      await queryInterface.addIndex('stripe_transfers', ['booking_type']);
    }

    // booking_id stays INTEGER and nullable (no strict FK)
    if (table.booking_id) {
      await queryInterface.changeColumn('stripe_transfers', 'booking_id', {
        type: Sequelize.INTEGER,
        allowNull: true
      });
    }
  },

  async down(queryInterface, Sequelize) {
    // Recreate delivery-specific columns and indexes to rollback consolidation
    await queryInterface.addColumn('stripe_transfers', 'delivery_sender_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'DeliverySenders',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Foreign key to DeliverySender for delivery-related transfers'
    });

    await queryInterface.addColumn('stripe_transfers', 'delivery_sender_by_air_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'DeliverySenderByAir',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Foreign key to DeliverySenderByAir for air delivery-related transfers'
    });

    await queryInterface.addIndex('stripe_transfers', ['delivery_sender_id']);
    await queryInterface.addIndex('stripe_transfers', ['delivery_sender_by_air_id']);

    // Remove index and column for booking_type if they exist
    const table = await queryInterface.describeTable('stripe_transfers');
    if (table.booking_type) {
      try { await queryInterface.removeIndex('stripe_transfers', ['booking_type']); } catch (e) { /* ignore */ }
      await queryInterface.removeColumn('stripe_transfers', 'booking_type');
      // Drop enum type created for booking_type (Postgres specific)
      await queryInterface.sequelize.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
            WHERE t.typname = 'enum_stripe_transfers_booking_type'
          ) THEN
            DROP TYPE "enum_stripe_transfers_booking_type";
          END IF;
        END $$;
      `);
    }

    // Attempt to restore FK on booking_id to car_bookings if it was present
    await queryInterface.sequelize.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
          WHERE tc.table_name = 'stripe_transfers'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'booking_id'
        ) THEN
          ALTER TABLE stripe_transfers
          ADD CONSTRAINT stripe_transfers_booking_id_fkey
          FOREIGN KEY (booking_id)
          REFERENCES car_bookings(id)
          ON UPDATE CASCADE
          ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    // Note: Removing ENUM values is complex and risky in production
    // It's generally better to leave them in place to avoid data issues
    // If you really need to remove them, you would need to:
    // 1. Create a new ENUM type without the unwanted values
    // 2. Update the column to use the new type
    // 3. Drop the old ENUM type
    // This is commented out for safety:
    
    /*
    await queryInterface.sequelize.query(`
      CREATE TYPE "enum_stripe_transfers_transfer_type_new" AS ENUM (
        'car_listing', 'carrier_delivery', 'commission', 'refund'
      );
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TABLE stripe_transfers 
      ALTER COLUMN transfer_type TYPE "enum_stripe_transfers_transfer_type_new" 
      USING transfer_type::text::"enum_stripe_transfers_transfer_type_new";
    `);
    
    await queryInterface.sequelize.query(`
      DROP TYPE "enum_stripe_transfers_transfer_type";
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type_new" 
      RENAME TO "enum_stripe_transfers_transfer_type";
    `);
    */
  }
};
