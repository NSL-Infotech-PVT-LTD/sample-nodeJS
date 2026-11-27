'use strict';
const { Model } = require('sequelize');
const bcrypt = require('bcrypt');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {

    static associate(models) {
      User.hasMany(models.DeviceToken, {
        foreignKey: 'user_id',
        as: 'devices',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
      User.hasMany(models.Favourite, {
        foreignKey: 'user_id',
        as: 'favourites',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.DeliverySender, {
        foreignKey: 'user_id',
        as: 'deliveryRequests',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.DeliveryBids, {
        foreignKey: 'user_id',
        as: 'deliveryBidsAsAgent',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.DeliveryBids, {
        foreignKey: 'sender_id',
        as: 'deliveryBidsAsSender',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      // Rating and Review associations
      User.hasMany(models.CarOwnerRatingReview, {
        foreignKey: 'user_from_id',
        as: 'carOwnerReviewsGiven',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.CarOwnerRatingReview, {
        foreignKey: 'user_to_id',
        as: 'carOwnerReviewsReceived',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.DeliveryAgentRatingReview, {
        foreignKey: 'user_from_id',
        as: 'deliveryAgentReviewsGiven',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
      User.hasMany(models.DeliveryAgentRatingReview, {
        foreignKey: 'user_to_id',
        as: 'deliveryAgentReviewsReceived',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasOne(models.DeliveryAgent, {
        foreignKey: 'user_id',
        as: 'deliveryAgent',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });

      User.hasMany(models.DeliveryByAirRatingReview, {
        foreignKey: 'user_from_id',
        as: 'deliveryByAirReviewsGiven',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasMany(models.DeliveryByAirRatingReview, {
        foreignKey: 'user_to_id',
        as: 'deliveryByAirReviewsReceived',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasMany(models.DeletedAccount, {
        foreignKey: 'user_id',
        as: 'deletedAccount',
      });

      User.hasMany(models.HelpAndSupport, {
        foreignKey: 'user_id',
        as: 'helpAndSupports',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasMany(models.BankAccount, {
        foreignKey: 'user_id',
        as: 'bankAccounts',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasMany(models.WithdrawTransaction, {
        foreignKey: 'user_id',
        as: 'withdrawTransactions',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });

      User.hasMany(models.EarningHistory, {
        foreignKey: 'user_id',
        as: 'earningHistories',
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
  }

  User.init({
    name: DataTypes.STRING,
    email: DataTypes.STRING,
    password: DataTypes.STRING,
    profileimage: DataTypes.STRING,
    phone_no: {
      type: DataTypes.STRING,
      allowNull: true,
      get() {
        const rawValue = this.getDataValue('phone_no');
        return rawValue ? rawValue : "";
      },
    },
    gender: DataTypes.STRING,
    latitude: DataTypes.STRING,
    longitude: DataTypes.STRING,
    govt_id_type: DataTypes.STRING,
    govt_id_number: DataTypes.STRING,
    govt_id_front_image: DataTypes.STRING,
    govt_id_back_image: DataTypes.STRING,
    otp: DataTypes.STRING,
    otp_expire: DataTypes.DATE,
    is_verified: DataTypes.ENUM('0', '1'),
    is_agree: DataTypes.ENUM('0', '1'),
    // Newly added columns
    apple_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    google_id: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'banned'),
      defaultValue: 'active',
      allowNull: false,
    },
    address: DataTypes.STRING,
    wants_to_rent_car: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    wants_to_list_car: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    wants_to_deliver_package: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    wants_to_send_package: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    wants_to_deliver_package_by_air: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    wants_to_send_package_by_air: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
    },
    // Stripe account fields
    stripe_account_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for receiving payments'
    },
    stripe_customer_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe customer ID for making payments'
    },
    stripe_account_status: {
      type: DataTypes.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the Stripe Connect account'
    },
    car_listing_stripe_account_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for car listing payments'
    },
    car_listing_stripe_account_status: {
      type: DataTypes.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the car listing Stripe Connect account'
    },
    carrier_delivery_stripe_account_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stripe Connect account ID for carrier delivery payments'
    },
    carrier_delivery_stripe_account_status: {
      type: DataTypes.ENUM('pending', 'active', 'restricted', 'disabled'),
      allowNull: true,
      defaultValue: 'pending',
      comment: 'Status of the carrier delivery Stripe Connect account'
    },
    socket_id: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Stores the user\'s socket connection ID',
    },
    is_agent_online: {
      type: DataTypes.ENUM('0', '1'),
      allowNull: false,
      defaultValue: '0',
      comment: 'Agent online status: 0 = offline, 1 = online'
    },
    is_on_delivery: {
      type: DataTypes.ENUM('0', '1'),
      defaultValue: '0',
      allowNull: false,
      comment: 'Indicates if the user is currently on delivery',
    },
    passport_number: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Passport number of the user',
    },
    passport_front_image: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Front side image of passport',
    },
    passport_back_image: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Back side image of passport',
    },
    timezone: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'User timezone (e.g., America/New_York)',
    },
    is_govt_id_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Set to true when SumSub KYC verification is approved',
    },
    govt_id_status: {
      type: DataTypes.ENUM('under_review', 'approved', 'rejected', 'duplicate'),
      allowNull: true,
      defaultValue: null,
      comment: 'SumSub KYC status: under_review | approved | rejected | duplicate',
    },
    is_driver_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Set to true when SumSub KYC verification is approved',
    },
    is_passport_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      comment: 'Set to true when SumSub KYC verification is approved',
    },
    govt_id_rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: null,
      comment: 'Rejection or duplicate reason from SumSub webhook',
    },
  }, {
    sequelize,
    modelName: 'User',
    tableName: 'Users', // Explicitly set table name to 'users'
    paranoid: true,          // 👈 enable soft delete
    deletedAt: 'deletedAt',  // 👈 soft delete column
  });

  // Hash password before saving to the database
  User.beforeCreate(async (user) => {
    if (typeof user.password === 'string' && user.password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      user.password = hashedPassword;
    } else if (!user.google_id && !user.apple_id) {
      throw new Error('Password must be a non-empty string');
    }
  });

  // After soft delete hook -> log into DeletedAccounts
  User.afterDestroy(async (user, options) => {
    const { DeletedAccount } = sequelize.models;
    const reason = options.reason || 'No reason provided';

    await DeletedAccount.create({
      user_id: user.id,
      reason,
    });
  });

  return User;
};
