'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Update DeliveryBids table status ENUM
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliveryBids" 
      ALTER COLUMN "status" TYPE VARCHAR(255)
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliveryBids" 
      ADD CONSTRAINT "DeliveryBids_status_check" 
      CHECK ("status" IN ('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'))
    `);

    // Update DeliverySenders table status ENUM
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliverySenders" 
      ALTER COLUMN "status" TYPE VARCHAR(255)
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliverySenders" 
      ADD CONSTRAINT "DeliverySenders_status_check" 
      CHECK ("status" IN ('pending', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled'))
    `);
  },

  async down(queryInterface, Sequelize) {
    // Remove constraints first
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliveryBids" 
      DROP CONSTRAINT IF EXISTS "DeliveryBids_status_check"
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliverySenders" 
      DROP CONSTRAINT IF EXISTS "DeliverySenders_status_check"
    `);

    // Revert to original ENUM values
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliveryBids" 
      ADD CONSTRAINT "DeliveryBids_status_check_old" 
      CHECK ("status" IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled'))
    `);
    
    await queryInterface.sequelize.query(`
      ALTER TABLE "DeliverySenders" 
      ADD CONSTRAINT "DeliverySenders_status_check_old" 
      CHECK ("status" IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled'))
    `);
  }
};
