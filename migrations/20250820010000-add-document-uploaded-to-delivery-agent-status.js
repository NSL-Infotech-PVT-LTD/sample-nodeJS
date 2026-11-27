'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Postgres enum alteration: add new value if not exists
    // Try standard ALTER TYPE ADD VALUE; if it errors when value exists, wrap in DO block
    await queryInterface.sequelize.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_type t
          JOIN pg_enum e ON t.oid = e.enumtypid
          JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'enum_DeliveryAgents_status' AND e.enumlabel = 'document_uploaded'
        ) THEN
          ALTER TYPE "enum_DeliveryAgents_status" ADD VALUE 'document_uploaded';
        END IF;
      END$$;
    `);
  },

  async down(queryInterface, Sequelize) {
    // Removing a value from a Postgres enum requires type recreation
    // 1) Rename old type
    // 2) Create new type without the value
    // 3) Alter column to new type using cast
    // 4) Drop old type
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliveryAgents" ALTER COLUMN "status" DROP DEFAULT;
      ALTER TYPE "enum_DeliveryAgents_status" RENAME TO "enum_DeliveryAgents_status_old";
      CREATE TYPE "enum_DeliveryAgents_status" AS ENUM ('active', 'inactive', 'pending', 'waiting');
      ALTER TABLE "DeliveryAgents" ALTER COLUMN "status" TYPE "enum_DeliveryAgents_status" USING "status"::text::"enum_DeliveryAgents_status";
      DROP TYPE "enum_DeliveryAgents_status_old";
      ALTER TABLE "DeliveryAgents" ALTER COLUMN "status" SET DEFAULT 'waiting';
    `);
  }
};


