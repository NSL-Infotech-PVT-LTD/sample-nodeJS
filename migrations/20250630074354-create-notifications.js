'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Notifications', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      user_id: {
        type: Sequelize.INTEGER,
        references: { model: 'Users', key: 'id' },  // FK
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      type:   { type: Sequelize.STRING, allowNull: false },
      title:  { type: Sequelize.STRING, allowNull: false },
      body:   { type: Sequelize.STRING },

      is_read: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      },

      /** ——— timestamps ——— **/
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Notifications');
  },
};
