// models/notification.js
'use strict';

module.exports = (sequelize, DataTypes) => {
  const Notification = sequelize.define(
    'Notification',
    {
      id: {
        type:          DataTypes.INTEGER,
        primaryKey:    true,
        autoIncrement: true,
        allowNull:     false,
      },

      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,                // can be null if you keep the ON DELETE SET NULL rule
      },

      type: {
        type:      DataTypes.STRING,
        allowNull: false,
      },

      title: {
        type:      DataTypes.STRING,
        allowNull: false,
      },

      body: {
        type: DataTypes.STRING,
      },

      is_read: {
        type:         DataTypes.BOOLEAN,
        allowNull:    false,
        defaultValue: false,
      },
    },
    {
      tableName:  'Notifications',      // must match the migration
      underscored: false,              // change to true if you prefer snake_case columns
      timestamps: true,                // createdAt / updatedAt managed automatically
    }
  );

  /** ─── Associations ────────────────────────────────────────────────── */
  Notification.associate = (models) => {
    // Each notification “belongs to” one user
    Notification.belongsTo(models.User, {
      foreignKey: 'user_id',
      as:         'user',
      onUpdate:   'CASCADE',
      onDelete:   'SET NULL',
    });
  };

  return Notification;
};
