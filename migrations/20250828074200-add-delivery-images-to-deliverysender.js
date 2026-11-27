'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('DeliverySenders', 'delivery_start_image', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('DeliverySenders', 'delivery_complete_image', {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('DeliverySenders', 'delivery_start_image');
    await queryInterface.removeColumn('DeliverySenders', 'delivery_complete_image');
  }
};
