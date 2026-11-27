'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {

    await queryInterface.addColumn('Users', 'gender', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'latitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'longitude', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'govt_id_type', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'govt_id_number', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'govt_id_front_image', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn('Users', 'govt_id_back_image', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'gender');
    await queryInterface.removeColumn('Users', 'latitude');
    await queryInterface.removeColumn('Users', 'longitude');
    await queryInterface.removeColumn('Users', 'govt_id_type');
    await queryInterface.removeColumn('Users', 'govt_id_number');
    await queryInterface.removeColumn('Users', 'govt_id_front_image');
    await queryInterface.removeColumn('Users', 'govt_id_back_image');
  }
};
