'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('Users', 'is_passport_verified', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            comment: 'Set to true when SumSub KYC verification is approved for passport',
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn('Users', 'is_passport_verified');
    },
};
