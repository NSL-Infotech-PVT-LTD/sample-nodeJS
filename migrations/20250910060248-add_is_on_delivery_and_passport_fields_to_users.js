'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('Users', 'is_on_delivery', {
      type: Sequelize.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0',
      comment: 'Indicates if the user is currently on delivery',
    });

    await queryInterface.addColumn('Users', 'passport_number', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Passport number of the user',
    });

    await queryInterface.addColumn('Users', 'passport_front_image', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Front side image of passport',
    });

    await queryInterface.addColumn('Users', 'passport_back_image', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Back side image of passport',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('Users', 'is_on_delivery');
    await queryInterface.removeColumn('Users', 'passport_number');
    await queryInterface.removeColumn('Users', 'passport_front_image');
    await queryInterface.removeColumn('Users', 'passport_back_image');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_Users_is_on_delivery";');
  }
};
