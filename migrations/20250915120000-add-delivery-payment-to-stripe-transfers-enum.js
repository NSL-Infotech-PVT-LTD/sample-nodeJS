'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add 'delivery_payment' to the transfer_type enum
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_stripe_transfers_transfer_type" 
      ADD VALUE 'delivery_payment';
    `);
  },

  async down(queryInterface, Sequelize) {
    // Note: PostgreSQL doesn't support removing enum values directly
    // This would require recreating the enum type and updating all references
    // For safety, we'll leave this as a comment
    console.log('Warning: Cannot remove enum value "delivery_payment" from enum_stripe_transfers_transfer_type');
    console.log('This would require recreating the enum type and updating all references');
  }
};
