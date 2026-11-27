'use strict';

const bcrypt = require('bcrypt'); // For password hashing

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const hashedPassword = await bcrypt.hash('Admin@123', 10); // Hash the password before seeding

    return queryInterface.bulkInsert('Admins', [
      {
        name: 'Admin',
        email: 'admin@rentndeliver.com',
        password: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ], {});
  },

  down: async (queryInterface, Sequelize) => {
    return queryInterface.bulkDelete('Admins', null, {});
  }
};
