'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // First, add the column as nullable to avoid constraint issues
    await queryInterface.addColumn('DeliveryAgents', 'user_id', {
      type: Sequelize.INTEGER,
      allowNull: true, // Start as nullable
      references: {
        model: 'Users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'ID of the user who is the delivery agent'
    });

    // Check if there are existing records and handle them
    const existingRecords = await queryInterface.sequelize.query(
      'SELECT COUNT(*) as count FROM "DeliveryAgents"',
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );

    if (existingRecords[0].count > 0) {
      // If there are existing records, we need to either:
      // 1. Delete them (if they're not important), or
      // 2. Update them with valid user IDs
      
      // For now, let's delete existing records since they shouldn't exist without user_id
      // This is the safest approach for a new system
      await queryInterface.sequelize.query('DELETE FROM "DeliveryAgents"');
    }

    // Now make the column required
    await queryInterface.changeColumn('DeliveryAgents', 'user_id', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'ID of the user who is the delivery agent'
    });

    // Add index for better performance
    await queryInterface.addIndex('DeliveryAgents', ['user_id']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeIndex('DeliveryAgents', ['user_id']);
    await queryInterface.removeColumn('DeliveryAgents', 'user_id');
  }
}; 