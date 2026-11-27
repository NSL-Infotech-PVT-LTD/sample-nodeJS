'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('Users', 'govt_id_status', {
            type: Sequelize.ENUM('under_review', 'approved', 'rejected', 'duplicate'),
            allowNull: true,
            defaultValue: null,
            comment: 'SumSub KYC status: under_review | approved | rejected | duplicate',
        });

        await queryInterface.addColumn('Users', 'govt_id_rejection_reason', {
            type: Sequelize.TEXT,
            allowNull: true,
            defaultValue: null,
            comment: 'Reason for rejection or duplicate as received from SumSub webhook',
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.removeColumn('Users', 'govt_id_rejection_reason');
        await queryInterface.removeColumn('Users', 'govt_id_status');
    },
};
