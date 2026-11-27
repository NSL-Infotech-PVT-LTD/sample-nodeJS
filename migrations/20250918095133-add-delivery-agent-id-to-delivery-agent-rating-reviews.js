'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliveryAgentRatingReviews', 'delivery_agent_id', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'DeliveryAgents',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
      comment: 'ID of the delivery agent linked to this rating/review'
    });

    // Add index for faster queries
    await queryInterface.addIndex('DeliveryAgentRatingReviews', ['delivery_agent_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('DeliveryAgentRatingReviews', ['delivery_agent_id']);
    await queryInterface.removeColumn('DeliveryAgentRatingReviews', 'delivery_agent_id');
  }
};
