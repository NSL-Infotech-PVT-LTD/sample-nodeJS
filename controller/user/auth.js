require('dotenv').config();
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const axios = require('axios');

const streamifier = require('streamifier');
const cloudinary = require("cloudinary").v2;
const { Op, fn, col, where } = require('sequelize');
// const moment = require("moment");
const moment = require("moment-timezone");

const sendEmail = require('../../config/services/emailServices');
const allAirportJson = require('../../config/services/csvjson.json');
const { successResponse, errorResponse } = require('../../config/services/responseHandler');
const StripeService = require('../../config/services/stripeServices');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = process.env;
const {
  User,
  DeletedAccount,
  DeleteAccountReason,
  HelpAndSupport,
  Notification,
  DeviceToken,
  UnuploadedImage,
  DeliveryAgent,
  Car,
  CarBooking,
  DeliverySender,
  DeliveryAgentByAir,
  DeliverySenderByAir
} = require('../../models');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
/**************** Sign-Up-User *************/
async function signUp(req, res) {
  try {
    const { name, email, password, confirmPassword, phone_no, is_agree, device_type, device_token, timezone } = req.body;

    const normalizedEmail = email.toLowerCase();

    // Check if passwords match
    if (password !== confirmPassword) {
      return errorResponse(res, 'Passwords do not match', 422);
    }

    // Generate OTP
    const otp = crypto.randomInt(1000, 9999).toString(); // Generate a 6-digit OTP
    const otpExpire = new Date();
    otpExpire.setMinutes(otpExpire.getMinutes() + 15); // OTP expires in 15 minutes

    // Email content
    const subject = "Your OTP for Registration";
    const text = `Your OTP for registration is: ${otp}. It will expire in 15 minutes.`;
    const html = `<p>Your OTP for registration is: <b>${otp}</b>. It will expire in 15 minutes.</p>`;

    // Check if the user already exists
    // const existingUser = await User.findOne({ where: { email } });
    // const existingUser = await User.findOne({ where: { email:normalizedEmail } });
    const existingUser = await User.findOne({
      where: where(
        fn('LOWER', col('email')),
        email.toLowerCase().trim()
      ),
    });
    if (existingUser) {

      // Check if the user is not verified
      if (existingUser.is_verified !== '1') {
        await existingUser.update({ otp: otp, otp_expire: otpExpire });

        const emailResponse = await sendEmail(email, subject, text, html);
        return errorResponse(res, 'User not verified yet! OTP has been sent to your email.', 409);
      }
      errorResponse(res, 'User already exists', 422);
      return;
    }

    // Create the user in the database
    const user = await User.create({
      name,
      email,
      password,
      phone_no,
      is_agree,
      timezone,
      otp: otp,
      otp_expire: otpExpire
    });

    // Save device information in the DeviceToken model
    if (device_token && device_type) {
      await DeviceToken.create({
        user_id: user.id, // Associate the device with the newly created user
        device_type,
        device_token,
      });
    }

    // Send OTP email
    const emailResponse = await sendEmail(email, subject, text, html);

    // Prepare response object
    let responseData = user.toJSON();
    responseData.agent_vehicle_status = "Not Registered"; // user not interested

    const data = { message: "User created successfully. OTP sent to email.", user: responseData };
    successResponse(res, data, 201);
  } catch (error) {
    console.log(error);
    // errorResponse(res,'Internal server error', 500);
    errorResponse(res, error, 500);
  }
}

/**************** Resend Otp-User *************/
async function resendOtp(req, res) {
  try {
    const { email } = req.body;

    const normalizedEmail = email.toLowerCase();

    // let user = await User.findOne({
    //     where: { email: normalizedEmail }
    // });

    let user = await User.findOne({
      where: where(
        fn('LOWER', col('email')),
        email.toLowerCase().trim()
      ),
    });
    // Check if the user exists
    // let user = await User.findOne({ where: { email } });

    if (user) {
      // Generate a new OTP
      const otp = crypto.randomInt(1000, 9999).toString(); // Generate a 6-digit OTP
      const otpExpire = new Date();
      otpExpire.setMinutes(otpExpire.getMinutes() + 15); // OTP expires in 15 minutes

      // Update the user's OTP and expiration time
      await user.update({ otp, otp_expire: otpExpire });

      // Send OTP email
      // sendEmail(email, 'Your OTP for Verification', `Your OTP is: ${otp}. It will expire in 15 minutes.`);
      const subject = "Your OTP for Verification";
      const text = `Your OTP for Verification is: ${otp}. It will expire in 15 minutes.`;
      const html = `<p>Your OTP for Verification is: <b>${otp}</b>. It will expire in 15 minutes.</p>`;

      // Send OTP email
      const emailResponse = await sendEmail(email, subject, text, html);

      const data = { message: "OTP resent successfully." };
      successResponse(res, data);
    } else {
      errorResponse(res, 'User not found', 422);
    }
  } catch (error) {
    console.error(error);
    errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Verify-User *************/
async function verifyUser(req, res) {
  try {
    const { email, otp } = req.body;

    const normalizedEmail = email.toLowerCase();

    // let user = await User.findOne({
    //     where: { email: normalizedEmail }
    // });
    let user = await User.findOne({
      where: where(
        fn('LOWER', col('email')),
        email.toLowerCase().trim()
      ),
    });
    // Check if the user exists
    // let user = await User.findOne({ where: { email } });

    if (!user) {
      errorResponse(res, 'User not found', 422);
      return;
    }

    if (user.status !== 'active') {
      return errorResponse(res, `Your account is currently ${user.status}. Please contact support.`, 422);
    }
    // Check if the OTP matches and is not expired
    if (user.otp !== otp) {
      errorResponse(res, 'Invalid OTP', 422);
      return;
    }

    if (new Date() > user.otp_expire) {
      errorResponse(res, 'OTP expired', 422);
      return;
    }

    // Generate JWT token
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: user.timezone
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });  // Set an expiration for the token (e.g., 1 hour)

    // Check if the user is verified
    if (user.is_verified == '1') {
      return successResponse(res, { message: 'Otp verified successfully', user: user, token: token });
    }

    const stripeCustomer = await StripeService.createCustomer(user);
    user.stripe_customer_id = stripeCustomer.id;
    // Update user as verified
    await user.update({ is_verified: "1", otp: null, otp_expire: null, stripe_customer_id: stripeCustomer.id });


    // console.log(`Stripe customer created: ${stripeCustomer.id}`);

    const subject = "🎉 Welcome to RentNDeliver — Your Account is Verified!";

    const text = `Hi ${user.name}, welcome to RentNDeliver! Your account has been successfully verified.`;

    const html = `
        <div style="font-family: Arial, sans-serif; background:#f5f7fa; padding:30px;">
            <div style="max-width:600px; margin:auto; background:#ffffff; padding:40px; border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,0.08);">


                <!-- Welcome Message -->
                <h2 style="color:#333; font-size:24px; text-align:center;">Welcome, ${user.name}! 🎉</h2>

                <p style="font-size:16px; color:#555; line-height:1.6; margin-top:20px;">
                    We're excited to let you know that your RentNDeliver account has been 
                    <b style="color:#0066ff;">successfully verified</b>.  
                </p>

                <p style="font-size:16px; color:#555; line-height:1.6;">
                    You now have full access to all features and services inside the RentNDeliver application.
                </p>

                <!-- Footer -->
                <p style="margin-top:35px; color:#888; font-size:14px; text-align:center;">
                    If you need help, reply to this email — our support team is here for you.
                </p>
            </div>
        </div>
        `;

    // ✅ Send welcome email
    await sendEmail(email, subject, text, html);

    // Prepare response object
    let responseData = user.toJSON();
    responseData.agent_vehicle_status = "Not Registered"; // user not interested

    const data = { message: 'User verified successfully', user: responseData, token: token };
    successResponse(res, data);
  } catch (error) {
    // console.error(error);
    errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Login-User *************/
async function login(req, res) {
  try {
    const { email, password, device_type, device_token, timezone } = req.body;

    // Check if the user exists
    // let user = await User.findOne({ where: { email } });

    const normalizedEmail = email.toLowerCase();

    let user = await User.findOne({
      // where: { email },
      // where: { email: normalizedEmail },
      where: where(
        fn('LOWER', col('email')),
        email.toLowerCase().trim()
      ),
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: ["status"],
        },
      ],
    });
    if (!user) {
      return errorResponse(res, 'User not found', 422);
    }

    if (user.status !== 'active') {
      return errorResponse(res, `Your account is currently ${user.status}. Please contact support.`, 422);

    }
    // Check if the user is verified
    if (user.is_verified !== '1') {
      // Generate a new OTP
      const otp = crypto.randomInt(1000, 9999).toString(); // Generate a 6-digit OTP
      const otpExpire = new Date();
      otpExpire.setMinutes(otpExpire.getMinutes() + 15); // OTP expires in 15 minutes

      // Update the user's OTP and expiration time
      await user.update({ otp: otp, otp_expire: otpExpire, timezone });

      // Send OTP email
      // sendEmail(email, 'Your OTP for Verification', `Your OTP is: ${otp}. It will expire in 15 minutes.`);
      const subject = "Your OTP for Verification";
      const text = `Your OTP for Verification is: ${otp}. It will expire in 15 minutes.`;
      const html = `<p>Your OTP for Verification is: <b>${otp}</b>. It will expire in 15 minutes.</p>`;

      // Send OTP email
      const emailResponse = await sendEmail(email, subject, text, html);
      return errorResponse(res, 'User not verified yet! OTP has been sent to your email.', 409);
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return errorResponse(res, 'Invalid email or password', 422);
    }

    // ✅ Create Stripe customer if not already exists
    if (!user.stripe_customer_id) {
      const stripeCustomer = await StripeService.createCustomer(user);
      user.stripe_customer_id = stripeCustomer.id;
      await user.update({ stripe_customer_id: stripeCustomer.id });
    }

    // Check if device token already exists
    if (device_token && device_type) {
      const existingDevice = await DeviceToken.findOne({
        where: { user_id: user.id, device_type, device_token }
      });

      if (!existingDevice) {
        await DeviceToken.create({
          user_id: user.id,
          device_type,
          device_token,
        });
      }
    }

    // Generate JWT token
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: timezone
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' }); // Token expires in 1 hour

    // Prepare response object
    let responseData = user.toJSON();

    // Add agent_vehicle_status key
    if (user.wants_to_deliver_package == "1") {
      if (user.deliveryAgent) {
        responseData.agent_vehicle_status = user.deliveryAgent.status;
      } else {
        responseData.agent_vehicle_status = "Not Registered"; // or "not_registered"
      }
    } else {
      responseData.agent_vehicle_status = "Not Registered"; // user not interested
    }
    // Update the user's OTP and expiration time
    await user.update({ timezone });

    return successResponse(res, { message: 'Login successful', user: responseData, token });
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** registerORLoginUsingGoogle-User *************/
async function registerORLoginUsingGoogle(req, res) {
  try {
    const { name, email, google_id, device_type, device_token } = req.body;

    const normalizedEmail = email.toLowerCase();

    // Check if user exists by google_id
    // let user = await User.findOne({ where: { google_id } });
    let user = await User.findOne({
      where: { google_id },
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: ["status"],
        },
      ],
    });
    if (user) {

      if (user.status !== 'active') {
        return errorResponse(res, `Your account is currently ${user.status}. Please contact support.`, 422);
      }

      // If name is provided, update it
      if (name) {
        await user.update({ name });
      }
    } else {

      // If google_id is not found, check if user exists by email
      // user = await User.findOne({ where: { email } });
      // user = await User.findOne({ where: { email:normalizedEmail } });

      user = await User.findOne({
        where: where(
          fn('LOWER', col('email')),
          email.toLowerCase().trim()
        ),
      });

      if (user) {

        // Update the existing user's google_id
        await user.update({ google_id });
      } else {
        // If neither google_id nor email exist, create a new user
        user = await User.create({ name, email, google_id, is_verified: '1', is_agree: '1' });
      }
    }

    // ✅ Create Stripe customer if not already exists
    if (!user.stripe_customer_id) {
      const stripeCustomer = await StripeService.createCustomer(user);
      user.stripe_customer_id = stripeCustomer.id;
      await user.update({ stripe_customer_id: stripeCustomer.id });
    }

    // Store device token if provided
    if (device_token && device_type) {
      const existingDevice = await DeviceToken.findOne({
        where: { user_id: user.id, device_type, device_token }
      });

      if (!existingDevice) {
        await DeviceToken.create({ user_id: user.id, device_type, device_token });
      }
    }

    // Generate JWT token
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '30d' });

    // Prepare response object
    let responseData = user.toJSON();

    // Add agent_vehicle_status key
    if (user.wants_to_deliver_package == "1") {
      if (user.deliveryAgent) {
        responseData.agent_vehicle_status = user.deliveryAgent.status;
      } else {
        responseData.agent_vehicle_status = "Not Registered"; // or "not_registered"
      }
    } else {
      responseData.agent_vehicle_status = "Not Registered"; // user not interested
    }

    return successResponse(res, { message: 'Login successful', social_login: true, token, user: responseData });
  } catch (error) {
    console.error(error);
    return errorResponse(res, error, 500);
  }
}

/**************** registerORLoginUsingApple-User *************/
async function registerORLoginUsingApple(req, res) {
  try {
    const { name, email, apple_id, device_type, device_token } = req.body;

    const normalizedEmail = email.toLowerCase();
    // Check if user exists by apple_id
    // let user = await User.findOne({ where: { apple_id } });
    let user = await User.findOne({
      where: { apple_id },
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: ["status"],
        },
      ],
    });

    if (user) {

      if (user.status !== 'active') {
        return errorResponse(res, `Your account is currently ${user.status}. Please contact support.`, 422);
      }

      // If name is provided, update it
      if (name) {
        await user.update({ name });
      }
    } else {
      // If apple_id is not found, check if user exists by email
      // user = await User.findOne({ where: { email } });
      // user = await User.findOne({ where: { email:normalizedEmail } });
      user = await User.findOne({
        where: where(
          fn('LOWER', col('email')),
          email.toLowerCase().trim()
        ),
      });
      if (user) {

        // Update the existing user's apple_id
        await user.update({ apple_id });
      } else {
        // If neither apple_id nor email exist, create a new user
        user = await User.create({ name, email, apple_id, is_verified: '1', is_agree: '1' });
      }
    }

    // ✅ Create Stripe customer if not already exists
    if (!user.stripe_customer_id) {
      const stripeCustomer = await StripeService.createCustomer(user);
      user.stripe_customer_id = stripeCustomer.id;
      await user.update({ stripe_customer_id: stripeCustomer.id });
    }

    // Store device token if provided
    if (device_token && device_type) {
      const existingDevice = await DeviceToken.findOne({
        where: { user_id: user.id, device_type, device_token }
      });

      if (!existingDevice) {
        await DeviceToken.create({ user_id: user.id, device_type, device_token });
      }
    }

    // Generate JWT token
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '30d' });

    // Prepare response object
    let responseData = user.toJSON();

    // Add agent_vehicle_status key
    if (user.wants_to_deliver_package == "1") {
      if (user.deliveryAgent) {
        responseData.agent_vehicle_status = user.deliveryAgent.status;
      } else {
        responseData.agent_vehicle_status = "Not Registered"; // or "not_registered"
      }
    } else {
      responseData.agent_vehicle_status = "Not Registered"; // user not interested
    }

    return successResponse(res, { message: 'Login successful', social_login: true, token, user: responseData });
  } catch (error) {
    console.error(error);
    return errorResponse(res, error, 500);
  }
}

/**************** Reset Password-User *************/
async function resetPassword(req, res) {
  try {
    const { email, password, confirmPassword, device_type, device_token } = req.body;

    const normalizedEmail = email.toLowerCase();

    // Check if passwords match
    if (password !== confirmPassword) {
      return errorResponse(res, 'Passwords do not match', 422);
    }

    // Check if the user exists
    // let user = await User.findOne({ where: { email } });
    // let user = await User.findOne({ where: { email:normalizedEmail } });
    let user = await User.findOne({
      where: where(
        fn('LOWER', col('email')),
        email.toLowerCase().trim()
      ),
    });

    if (!user) {
      return errorResponse(res, 'User not found', 422);
    }

    // Check if the user is verified
    if (user.is_verified !== '1') {
      return errorResponse(res, 'User not verified yet!', 409);
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (isPasswordValid) {
      return errorResponse(res, `You Can't use your old password`, 422);
    }
    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user's password
    await User.update({ password: hashedPassword }, { where: { id: user.id } });

    // Check if device token already exists
    if (device_token && device_type) {
      const existingDevice = await DeviceToken.findOne({
        where: { user_id: user.id, device_type, device_token }
      });

      if (!existingDevice) {
        await DeviceToken.create({
          user_id: user.id,
          device_type,
          device_token,
        });
      }
    }

    // Generate JWT token
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: user.timezone
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

    return successResponse(res, { message: 'Password reset successfully', user, token });
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Change Password-User *************/
async function changePassword(req, res) {
  try {
    const { oldPassword, password, confirmPassword } = req.body;
    const user_id = req.user.id;

    // Check if user exists
    const user = await User.findOne({ where: { id: user_id } });

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Verify old password
    const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldPasswordValid) {
      return errorResponse(res, 'Old password is incorrect', 422);
    }

    // Validate if passwords match
    if (password !== confirmPassword) {
      return errorResponse(res, 'Passwords do not match', 422);
    }





    // Prevent reusing the old password
    const isNewPasswordSameAsOld = await bcrypt.compare(password, user.password);
    if (isNewPasswordSameAsOld) {
      return errorResponse(res, `You can't use your old password`, 422);
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user's password
    await User.update({ password: hashedPassword }, { where: { id: user_id } });

    // Generate new JWT token
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      timezone: user.timezone
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

    return successResponse(res, { message: 'Password changed successfully', user, token });

  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** User-Logout *************/
async function logout(req, res) {
  try {
    const user_id = req.user.id;
    const { device_type, device_token } = req.body;

    // Remove the device token
    await DeviceToken.destroy({
      where: { user_id, device_type, device_token }
    });

    return successResponse(res, { message: 'Logout successful' });
  } catch (error) {
    console.error(error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** User-profile *************/
// async function getProfile(req, res) {
//     try {
//         // Extract user ID from middleware (decoded JWT)
//         const userId = req.user.id;

//         // Fetch user details
//         const user = await User.findOne({
//             where: { id: userId },
//         });

//         if (!user) {
//             return errorResponse(res, "User not found", 404);
//         }

//         // Return user object directly inside data
//         return successResponse(res, user);
//     } catch (error) {
//         console.error(error);
//         return errorResponse(res, "Internal server error", 500);
//     }
// }
async function getProfile(req, res) {
  try {
    // Extract user ID from middleware (decoded JWT)
    const userId = req.user.id;

    // Fetch user details
    const user = await User.findOne({
      where: { id: userId },
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          attributes: ["id", "status"], // only fetch status field
        },
      ],
    });

    if (!user) {
      return errorResponse(res, "User not found", 404);
    }

    // Prepare response object
    let responseData = user.toJSON();

    // Add agent_vehicle_status key
    if (user.wants_to_deliver_package == "1") {
      if (user.deliveryAgent) {
        responseData.agent_vehicle_status = user.deliveryAgent.status;
      } else {
        responseData.agent_vehicle_status = "Not Registered"; // or "not_registered"
      }
    } else {
      responseData.agent_vehicle_status = "Not Registered"; // user not interested
    }

    // Return user object directly inside data
    return successResponse(res, responseData);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** User-profile *************/
async function getProfileById(req, res) {
  try {
    const userId = req.params.id;
    // Fetch user details
    const user = await User.findOne({
      where: { id: userId },
    });

    if (!user) {
      return errorResponse(res, "User not found", 404);
    }

    // Return user object directly inside data
    return successResponse(res, user);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Edit-User-profile *************/
async function editProfile(req, res) {
  try {
    const userId = req.user.id;
    const { name, phone_no, gender, latitude, longitude, passport_front_image, passport_back_image, govt_id_front_image, govt_id_back_image } = req.body;
    let profileimage = null;

    // Fetch user details
    const user = await User.findOne({ where: { id: userId } });
    if (!user) return errorResponse(res, "User not found", 404);

    // Upload profile image if provided
    if (req.file) {
      const result = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: "profile_images" }, (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }).end(req.file.buffer);
      });

      profileimage = result.secure_url;
    }

    // Update user details
    await user.update({
      ...(name && { name }),
      ...(phone_no && { phone_no }),
      ...(gender && { gender }),
      ...(latitude && { latitude }),
      ...(longitude && { longitude }),
      ...(passport_front_image && { passport_front_image }),
      ...(passport_back_image && { passport_back_image }),
      ...(govt_id_front_image && { govt_id_front_image }),
      ...(govt_id_back_image && { govt_id_back_image }),
      ...(profileimage && { profileimage }),
    });

    return successResponse(res, user);
  } catch (error) {
    console.error(error);
    return errorResponse(res, "Internal server error", 500);
  }
}

async function uploadGovtPassportImage(req, res) {
  try {
    const user_id = req.user.id;

    if (!req.file || !req.file.buffer) {
      return errorResponse(res, 'Image file is required', 422);
    }

    // Define the folder where the image will be uploaded
    const folder = 'my_govt_document/images';

    // Upload image to Cloudinary using a stream
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      streamifier.createReadStream(req.file.buffer).pipe(uploadStream);
    });

    // Save image details to the database
    const unuploadedImage = await UnuploadedImage.create({
      user_id,
      image: result.secure_url,
      public_id: result.public_id,
    });

    const data = {
      message: 'Government passport image uploaded successfully',
      image: unuploadedImage,
    };

    return successResponse(res, data, 201);
  } catch (error) {
    console.error('UploadGovtPassportImage Error:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Edit-User-profile *************/
async function updateUserGovtPassport(req, res) {
  try {
    const userId = req.user.id;
    const { govt_id_type, govt_id_number, govt_id_front_image, govt_id_back_image } = req.body;


    // ── fetch user ───────────────────────────
    const user = await User.findByPk(userId);
    if (!user) return errorResponse(res, "User not found", 404);

    if (govt_id_type == 'Passport') {
      await user.update({
        govt_id_type,
        passport_number: govt_id_number,
        passport_front_image: govt_id_front_image,
        passport_back_image: govt_id_back_image,
      });
    } else {
      await user.update({
        govt_id_type,
        govt_id_number,
        govt_id_front_image: govt_id_front_image,
        govt_id_back_image: govt_id_back_image,
      });
    }


    return successResponse(res, { message: 'Govt Id verified successfully' }, 200);
  } catch (err) {
    console.error(err);
    return errorResponse(res, "Internal server error", 500);
  }
}

/**************** Edit-User-profile *************/
async function verifyGovtId(req, res) {
  try {
    const userId = req.user.id;
    const { govt_id_type, govt_id_number } = req.body;
    console.log("____________******************----------BABA");
    // ── basic validations ────────────────────
    if (!govt_id_type || !govt_id_number) {
      return errorResponse(res, "Govt Id Type and Govt Id Number are required", 422);
    }
    if (
      !req.files?.govt_id_front_image?.length ||
      !req.files?.govt_id_back_image?.length
    ) {
      return errorResponse(res, "Both front and back ID images are required", 422);
    }

    // ── fetch user ───────────────────────────
    const user = await User.findByPk(userId);
    if (!user) return errorResponse(res, "User not found", 404);

    // ── upload helper ────────────────────────
    const uploadToCloudinary = (fileBuffer) =>
      new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: "govt_ids" },
          (err, result) => (err ? reject(err) : resolve(result.secure_url))
        ).end(fileBuffer);
      });

    // ── upload both images in parallel ───────
    const [frontUrl, backUrl] = await Promise.all([
      uploadToCloudinary(req.files.govt_id_front_image[0].buffer),
      uploadToCloudinary(req.files.govt_id_back_image[0].buffer),
    ]);

    // ── persist data ─────────────────────────
    await user.update({
      govt_id_type,
      govt_id_number,
      govt_id_front_image: frontUrl,
      govt_id_back_image: backUrl,
    });

    return successResponse(res, { message: 'Govt Id verified successfully' }, 200);
  } catch (err) {
    console.error(err);
    return errorResponse(res, "Internal server error", 500);
  }
}


async function deleteAllUnuploadedImagesFromCloudinary(req, res) {
  try {
    const images = await UnuploadedImage.findAll({
      attributes: ['id', 'public_id'],
      where: {
        public_id: { [Op.ne]: null }
      }
    });

    const publicIds = images.map(img => img.public_id);
    const idsToDelete = images.map(img => img.id);

    // Delete from Cloudinary
    for (const publicId of publicIds) {
      try {
        await cloudinary.uploader.destroy(publicId);
        console.log(`Deleted from Cloudinary: ${publicId}`);
      } catch (err) {
        console.error(`Failed to delete ${publicId}:`, err);
      }
    }

    // Delete from DB
    await UnuploadedImage.destroy({
      where: { id: { [Op.in]: idsToDelete } }
    });

    return successResponse(res, { message: 'Unuploaded images deleted from Cloudinary and DB' }, 200);
  } catch (error) {
    console.error('Error deleting unuploaded images:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

async function changeUserLocation(req, res) {
  try {
    const userId = req.user.id;
    const { address, longitude, latitude } = req.body;

    const user = await User.findByPk(userId);
    if (!user) return errorResponse(res, "User not found", 404);

    await user.update({
      address,
      longitude,
      latitude,
    });

    return successResponse(res, { message: 'User location updated successfully' }, 200);
  } catch (error) {
    console.error('Error updating user location:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

/**************** Create Car Listing Stripe Connect Account *************/
async function createCarListingStripeAccount(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Check if user already has a car listing Stripe account
    if (user.car_listing_stripe_account_id) {
      return errorResponse(res, 'Car listing Stripe account already exists', 409);
    }

    // Create Stripe Connect account for car listings
    const stripeAccount = await StripeService.createCarListingConnectAccount(user);

    // Update user with the new Stripe account details
    await user.update({
      car_listing_stripe_account_id: stripeAccount.id,
      car_listing_stripe_account_status: 'pending'
    });

    // Create account link for onboarding
    const accountLink = await StripeService.createAccountLink(stripeAccount.id, 'car_listing');

    return successResponse(res, {
      message: 'Car listing Stripe account created successfully',
      account_id: stripeAccount.id,
      account_link: accountLink.url,
      status: 'pending'
    });

  } catch (error) {
    console.error('Error creating car listing Stripe account:', error);
    return errorResponse(res, 'Failed to create car listing Stripe account', 500);
  }
}

/**************** Create Carrier Delivery Stripe Connect Account *************/
async function createCarrierDeliveryStripeAccount(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Check if user already has a carrier delivery Stripe account
    if (user.carrier_delivery_stripe_account_id) {
      return errorResponse(res, 'Carrier delivery Stripe account already exists', 409);
    }

    // Create Stripe Connect account for carrier delivery
    const stripeAccount = await StripeService.createCarrierDeliveryConnectAccount(user);

    // Update user with the new Stripe account details
    await user.update({
      carrier_delivery_stripe_account_id: stripeAccount.id,
      carrier_delivery_stripe_account_status: 'pending'
    });

    // Create account link for onboarding
    const accountLink = await StripeService.createAccountLink(stripeAccount.id, 'carrier_delivery');

    return successResponse(res, {
      message: 'Carrier delivery Stripe account created successfully',
      account_id: stripeAccount.id,
      account_link: accountLink.url,
      status: 'pending'
    });

  } catch (error) {
    console.error('Error creating carrier delivery Stripe account:', error);
    return errorResponse(res, 'Failed to create carrier delivery Stripe account', 500);
  }
}

/**************** Get Car Listing Stripe Account Status *************/
async function getCarListingAccountStatus(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.car_listing_stripe_account_id) {
      return errorResponse(res, 'Car listing Stripe account not found', 404);
    }

    // Get account details from Stripe
    const accountDetails = await StripeService.getAccountDetails(user.car_listing_stripe_account_id);

    // Update user's account status based on Stripe data
    let accountStatus = 'pending';
    if (accountDetails.charges_enabled && accountDetails.payouts_enabled) {
      accountStatus = 'active';
    } else if (accountDetails.charges_enabled) {
      accountStatus = 'restricted';
    }

    // Update user's account status in database
    await user.update({ car_listing_stripe_account_status: accountStatus });

    return successResponse(res, {
      message: 'Car listing account status retrieved successfully',
      account_status: accountStatus,
      charges_enabled: accountDetails.charges_enabled,
      payouts_enabled: accountDetails.payouts_enabled,
      details_submitted: accountDetails.details_submitted,
      requirements: accountDetails.requirements,
      stripe_account_id: user.car_listing_stripe_account_id
    });

  } catch (error) {
    console.error('Error checking car listing account status:', error);
    return errorResponse(res, 'Failed to check car listing account status', 500);
  }
}

/**************** Get Carrier Delivery Stripe Account Status *************/
async function getCarrierDeliveryAccountStatus(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.carrier_delivery_stripe_account_id) {
      return errorResponse(res, 'Carrier delivery Stripe account not found', 404);
    }

    // Get account details from Stripe
    const accountDetails = await StripeService.getAccountDetails(user.carrier_delivery_stripe_account_id);

    // Update user's account status based on Stripe data
    let accountStatus = 'pending';
    if (accountDetails.charges_enabled && accountDetails.payouts_enabled) {
      accountStatus = 'active';
    } else if (accountDetails.charges_enabled) {
      accountStatus = 'restricted';
    }

    // Update user's account status in database
    await user.update({ carrier_delivery_stripe_account_status: accountStatus });

    return successResponse(res, {
      message: 'Carrier delivery account status retrieved successfully',
      account_status: accountStatus,
      charges_enabled: accountDetails.charges_enabled,
      payouts_enabled: accountDetails.payouts_enabled,
      details_submitted: accountDetails.details_submitted,
      requirements: accountDetails.requirements,
      stripe_account_id: user.carrier_delivery_stripe_account_id
    });

  } catch (error) {
    console.error('Error checking carrier delivery account status:', error);
    return errorResponse(res, 'Failed to check carrier delivery account status', 500);
  }
}

/**************** Generate Car Listing Account Link *************/
async function generateCarListingAccountLink(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.car_listing_stripe_account_id) {
      return errorResponse(res, 'Car listing Stripe account not found. Please create one first.', 404);
    }

    // Generate account link for completing setup
    const accountLink = await StripeService.createAccountLink(user.car_listing_stripe_account_id, 'car_listing');

    // return successResponse(res, {
    //   message: 'Car listing account link generated successfully',
    //   account_link: accountLink.url,
    //   expires_at: accountLink.expires_at,
    //   stripe_account_id: user.car_listing_stripe_account_id
    // });
    return successResponse(res, {
      message: 'Car listing account link generated successfully',
      account_id: user.car_listing_stripe_account_id,
      account_link: accountLink.url,
      status: 'pending'
    });

  } catch (error) {
    console.error('Error generating car listing account link:', error);
    return errorResponse(res, 'Failed to generate car listing account link', 500);
  }
}

/**************** Generate Carrier Delivery Account Link *************/
async function generateCarrierDeliveryAccountLink(req, res) {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.carrier_delivery_stripe_account_id) {
      return errorResponse(res, 'Carrier delivery Stripe account not found. Please create one first.', 404);
    }

    // Generate account link for completing setup
    const accountLink = await StripeService.createAccountLink(user.carrier_delivery_stripe_account_id, 'carrier_delivery');

    // return successResponse(res, {
    //   message: 'Carrier delivery account link generated successfully',
    //   account_link: accountLink.url,
    //   expires_at: accountLink.expires_at,
    //   stripe_account_id: user.carrier_delivery_stripe_account_id
    // });

    return successResponse(res, {
      message: 'Carrier delivery account link generated successfully',
      account_id: user.carrier_delivery_stripe_account_id,
      account_link: accountLink.url,
      status: 'pending'
    });

  } catch (error) {
    console.error('Error generating carrier delivery account link:', error);
    return errorResponse(res, 'Failed to generate carrier delivery account link', 500);
  }
}

/**************** Generate Car Listing Account Link with Custom URLs *************/
async function generateCarListingAccountLinkWithCustomUrls(req, res) {
  try {
    const userId = req.user.id;
    const { return_url, refresh_url } = req.body;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.car_listing_stripe_account_id) {
      return errorResponse(res, 'Car listing Stripe account not found. Please create one first.', 404);
    }

    // Validate URLs
    if (!return_url || !refresh_url) {
      return errorResponse(res, 'Both return_url and refresh_url are required', 422);
    }

    // Generate account link with custom URLs
    const accountLink = await StripeService.createAccountLinkWithCustomUrls(
      user.car_listing_stripe_account_id,
      return_url,
      refresh_url
    );

    return successResponse(res, {
      message: 'Car listing account link generated successfully with custom URLs',
      account_link: accountLink.url,
      expires_at: accountLink.expires_at,
      stripe_account_id: user.car_listing_stripe_account_id,
      return_url: return_url,
      refresh_url: refresh_url
    });

  } catch (error) {
    console.error('Error generating car listing account link with custom URLs:', error);
    return errorResponse(res, 'Failed to generate car listing account link', 500);
  }
}

/**************** Generate Carrier Delivery Account Link with Custom URLs *************/
async function generateCarrierDeliveryAccountLinkWithCustomUrls(req, res) {
  try {
    const userId = req.user.id;
    const { return_url, refresh_url } = req.body;
    const user = await User.findByPk(userId);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (!user.carrier_delivery_stripe_account_id) {
      return errorResponse(res, 'Carrier delivery Stripe account not found. Please create one first.', 404);
    }

    // Validate URLs
    if (!return_url || !refresh_url) {
      return errorResponse(res, 'Both return_url and refresh_url are required', 422);
    }

    // Generate account link with custom URLs
    const accountLink = await StripeService.createAccountLinkWithCustomUrls(
      user.carrier_delivery_stripe_account_id,
      return_url,
      refresh_url
    );

    return successResponse(res, {
      message: 'Carrier delivery account link generated successfully with custom URLs',
      account_link: accountLink.url,
      expires_at: accountLink.expires_at,
      stripe_account_id: user.carrier_delivery_stripe_account_id,
      return_url: return_url,
      refresh_url: refresh_url
    });

  } catch (error) {
    console.error('Error generating carrier delivery account link with custom URLs:', error);
    return errorResponse(res, 'Failed to generate carrier delivery account link', 500);
  }
}

/**************** Handle Stripe Connect Redirect *************/
async function handleStripeConnectRedirect(req, res) {
  try {
    const { account_id, account_type } = req.query;

    // Validate account_type parameter
    if (!account_type || !['car_listing', 'carrier_delivery'].includes(account_type)) {
      return errorResponse(res, 'Invalid account type. Must be either "car_listing" or "carrier_delivery"', 422);
    }

    let user;
    let accountDetails;
    let accountStatus = 'pending';
    let stripeAccountId;

    if (account_type === 'car_listing') {
      // Fetch user by car listing Stripe account ID
      user = await User.findOne({ where: { car_listing_stripe_account_id: account_id } });
      if (!user) {
        return errorResponse(res, 'User not found for car listing account', 404);
      }

      // Get account details from Stripe
      accountDetails = await StripeService.getAccountDetails(user.car_listing_stripe_account_id);
      stripeAccountId = user.car_listing_stripe_account_id;

      // Update user's account status based on Stripe data
      if (accountDetails.charges_enabled && accountDetails.payouts_enabled) {
        accountStatus = 'active';
      } else if (accountDetails.charges_enabled) {
        accountStatus = 'restricted';
      }

      // Update user's account status in database
      await user.update({ car_listing_stripe_account_status: accountStatus });

    } else if (account_type === 'carrier_delivery') {
      // Fetch user by carrier delivery Stripe account ID
      user = await User.findOne({ where: { carrier_delivery_stripe_account_id: account_id } });
      if (!user) {
        return errorResponse(res, 'User not found for carrier delivery account', 404);
      }

      // Get account details from Stripe
      accountDetails = await StripeService.getAccountDetails(user.carrier_delivery_stripe_account_id);
      stripeAccountId = user.carrier_delivery_stripe_account_id;

      // Update user's account status based on Stripe data
      if (accountDetails.charges_enabled && accountDetails.payouts_enabled) {
        accountStatus = 'active';
      } else if (accountDetails.charges_enabled) {
        accountStatus = 'restricted';
      }

      // Update user's account status in database
      await user.update({ carrier_delivery_stripe_account_status: accountStatus });
    }

    // You can add custom logic here to handle the redirect
    // For example, update user status, send notifications, etc.

    // Return success response with correct account information
    return successResponse(res, {
      message: 'Stripe Connect setup completed successfully',
      account_type: account_type,
      account_status: accountStatus,
      charges_enabled: accountDetails.charges_enabled,
      payouts_enabled: accountDetails.payouts_enabled,
      details_submitted: accountDetails.details_submitted,
      requirements: accountDetails.requirements,
      stripe_account_id: stripeAccountId
    });

  } catch (error) {
    console.error('Error handling Stripe Connect redirect:', error);
    return errorResponse(res, 'Failed to handle Stripe Connect redirect', 500);
  }
}

/**************** Handle Stripe Connect Refresh *************/
async function handleStripeConnectRefresh(req, res) {
  try {
    const { account_id, account_type } = req.query;

    // Validate account_type parameter
    if (!account_type || !['car_listing', 'carrier_delivery'].includes(account_type)) {
      return errorResponse(res, 'Invalid account type. Must be either "car_listing" or "carrier_delivery"', 422);
    }

    let user;
    let accountLink;

    if (account_type === 'car_listing') {
      // Fetch user by car listing Stripe account ID
      user = await User.findOne({ where: { car_listing_stripe_account_id: account_id } });
      if (!user) {
        return errorResponse(res, 'User not found for car listing account', 404);
      }

      // Generate account link for completing setup
      accountLink = await StripeService.createAccountLink(user.car_listing_stripe_account_id, account_type);

    } else if (account_type === 'carrier_delivery') {
      // Fetch user by carrier delivery Stripe account ID
      user = await User.findOne({ where: { carrier_delivery_stripe_account_id: account_id } });
      if (!user) {
        return errorResponse(res, 'User not found for carrier delivery account', 404);
      }

      // Generate account link for completing setup
      accountLink = await StripeService.createAccountLink(user.carrier_delivery_stripe_account_id, account_type);
    }

    // Redirect to the account link URL
    if (accountLink && accountLink.url) {
      return res.redirect(accountLink.url);
    } else {
      return errorResponse(res, 'Failed to generate account link', 500);
    }

  } catch (error) {
    console.error('Error handling Stripe Connect refresh:', error);
    return errorResponse(res, 'Failed to handle Stripe Connect refresh', 500);
  }
}

/**************** Handle Airport Search *************/
async function allAirportData(req, res) {
  try {
    const searchQuery = (req.query.name || '').trim();

    if (!searchQuery) {
      return errorResponse(res, 'Name is required', 422);
    }

    const filteredAirports = allAirportJson.filter(airport => {
      const municipality = typeof airport.municipality === 'string' ? airport.municipality.toLowerCase() : '';
      const name = typeof airport.name === 'string' ? airport.name.toLowerCase() : '';
      const iataCode = typeof airport.iata_code === 'string' ? airport.iata_code.trim() : '';
      const type = typeof airport.type === 'string' ? airport.type.trim().toLowerCase() : '';

      return (
        (municipality.includes(searchQuery.toLowerCase()) || name.includes(searchQuery.toLowerCase())) &&
        iataCode !== '' &&
        type !== 'heliport' &&
        type !== 'seaplane_base'
      );
    });

    return successResponse(res, filteredAirports, 200);

  } catch (error) {
    console.error('Error fetching airport data:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}

// async function allNotification(req, res) {
//   try {
//     const userId = req.user.id;

//     const page  = parseInt(req.query.page)  || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const offset = (page - 1) * limit;

//     const { count, rows } = await Notification.findAndCountAll({
//       where: { user_id: userId },
//       limit,
//       offset,
//       order: [["createdAt", "DESC"]],
//     });

//     const formattedNotifications = rows.map((n) => {
//       const createdAt = moment(n.createdAt);
//       let dayLabel;

//       if (createdAt.isSame(moment(), "day")) {
//         dayLabel = "Today";
//       } else if (createdAt.isSame(moment().subtract(1, "day"), "day")) {
//         dayLabel = "Yesterday";
//       } else {
//         // dayLabel = createdAt.format("YYYY-MM-DD");
//         dayLabel = createdAt.format("dddd"); // e.g., Monday, Friday
//       }

//       return {
//         ...n.toJSON(),
//         dayLabel, // 🆕 new key
//       };
//     });

//     return successResponse(res, {
//       notifications: formattedNotifications,
//       pagination: {
//         total: count,
//         page,
//         limit,
//         totalPages: Math.ceil(count / limit),
//       },
//     }, 200);
//     // return successResponse(res,
//     //   formattedNotifications
//     // , 200);

//   } catch (error) {
//     console.error("Error fetching notifications:", error);
//     return errorResponse(res, "Internal server error", 500);
//   }
// }
async function allNotification(req, res) {
  try {
    const userId = req.user.id;
    const user_timezone = req.user?.timezone || "UTC";

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;

    const { count, rows } = await Notification.findAndCountAll({
      where: { user_id: userId },
      limit,
      offset,
      order: [["createdAt", "DESC"]],
    });

    const formattedNotifications = rows.map((n) => {
      const createdAt = moment(n.createdAt).tz(user_timezone);
      const now = moment().tz(user_timezone);

      let dayLabel;
      if (createdAt.isSame(now, "day")) {
        dayLabel = "Today";
      } else if (createdAt.isSame(now.clone().subtract(1, "day"), "day")) {
        dayLabel = "Yesterday";
      } else {
        dayLabel = createdAt.format("dddd"); // e.g., Monday
      }

      return {
        ...n.toJSON(),
        createdAt: createdAt.format(), // ✅ timezone-aware ISO string
        dayLabel,
      };
    });

    return successResponse(
      res,
      {
        notifications: formattedNotifications,
        pagination: {
          total: count,
          page,
          limit,
          totalPages: Math.ceil(count / limit),
        },
      },
      200
    );
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

async function allDeleteReason(req, res) {
  try {
    const userId = req.user.id;

    let userDeleteAccountReason = await DeleteAccountReason.findAll({
      where: { status: 'active' },
    });

    if (userDeleteAccountReason.length == 0) {
      userDeleteAccountReason = [];
    }

    return successResponse(res, userDeleteAccountReason, 200);

  } catch (error) {
    console.error("Error deleting user account:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

async function helpAndSupport(req, res) {
  try {
    const userId = req.user.id;
    const { title, description } = req.body; // <--- extract from body

    let helpAndSupport = await HelpAndSupport.create({
      user_id: userId,
      title,
      description
    });

    return successResponse(res, helpAndSupport, 201);

  } catch (error) {
    console.error("Error help and support :", error);
    return errorResponse(res, "Internal server error", 500);
  }
}

// async function deleteUserAccount(req, res) {
//   try {
//     const userId = req.user.id;
//     const { reason_id, reason } = req.body;

//     // 1. Check if user has cars with bookings preventing deletion
//     const userCars = await Car.findAll({ where: { user_id: userId } });

//     if (userCars.length > 0) {
//       const carIds = userCars.map(car => car.id);

//       const preventingBookings = await CarBooking.findAll({
//         where: {
//           car_id: { [Op.in]: carIds },
//           booking_status: { [Op.notIn]: ["completed", "cancel"] },
//         },
//       });

//       if (preventingBookings.length > 0) {
//         return errorResponse(
//           res,
//           "Cannot delete account. You have cars with active bookings.",
//           422
//         );
//       }
//     }

//     // 2. Check if user is a delivery agent with deliveries preventing deletion
//     const deliveryAgent = await DeliveryAgent.findOne({ where: { user_id: userId } });

//     if (deliveryAgent) {
//       const preventingDeliveries = await DeliverySender.findAll({
//         where: {
//           assigned_agent_id: deliveryAgent.id,
//           status: { [Op.notIn]: ["rejected", "completed", "cancelled"] },
//         },
//       });

//       if (preventingDeliveries.length > 0) {
//         return errorResponse(
//           res,
//           "Cannot delete account. You have active delivery requests.",
//           422
//         );
//       }
//     }

//     // 3. Check if user is a delivery agent by air with deliveries preventing deletion
//     const deliveryAgentByAir = await DeliveryAgentByAir.findOne({ where: { user_id: userId } });

//     if (deliveryAgentByAir) {
//       const preventingAirDeliveries = await DeliverySenderByAir.findAll({
//         where: {
//           assigned_agent_flight_id: deliveryAgentByAir.id,
//           status: { [Op.notIn]: ["completed", "cancelled"] },
//           booking_status: { [Op.in]: ["ongoing", "upcoming"] },
//         },
//       });

//       if (preventingAirDeliveries.length > 0) {
//         return errorResponse(
//           res,
//           "Cannot delete account. You have active air delivery requests.",
//           422
//         );
//       }
//     }

//     // 4. Soft delete user (assuming paranoid mode or using an `is_deleted` flag)
//     await DeletedAccount.create({
//       user_id: userId,
//       delete_account_reason_id:reason_id,
//       reason:reason,
//     });

//     return successResponse(res, { message: "User account deleted successfully" }, 200);

//   } catch (error) {
//     console.error("Error deleting user account:", error);
//     return errorResponse(res, "Internal server error", 500);
//   }
// }

async function deleteUserAccount(req, res) {
  try {
    const userId = req.user.id;
    const userPassword = req.user.password;
    const { reason_id, current_password, reason } = req.body;

    // Verify password
    const isPasswordValid = await bcrypt.compare(current_password, userPassword);
    if (!isPasswordValid) {
      return errorResponse(res, 'Invalid email or password', 422);
    }

    // Step 1. Check if user has cars with bookings preventing deletion
    const userCars = await Car.findAll({ where: { user_id: userId } });

    if (userCars.length > 0) {
      const carIds = userCars.map(car => car.id);

      const preventingBookings = await CarBooking.findAll({
        where: {
          car_id: { [Op.in]: carIds },
          booking_status: { [Op.notIn]: ["completed", "cancel"] },
        },
      });

      if (preventingBookings.length > 0) {
        return errorResponse(
          res,
          "Cannot delete account. You have cars with active bookings.",
          422
        );
      }
    }

    // Step 2. Check if user bookings preventing deletion
    const userCarBookings = await CarBooking.findAll({
      where: {
        user_id: userId,
        booking_status: { [Op.notIn]: ["completed", "cancel"] },
      },
    });

    if (userCarBookings.length > 0) {
      return errorResponse(
        res,
        "Cannot delete account. You have active car bookings.",
        422
      );
    }

    // Step 3. Check if user is a delivery agent with deliveries preventing deletion
    const deliveryAgent = await DeliveryAgent.findOne({ where: { user_id: userId } });

    if (deliveryAgent) {
      const preventingDeliveries = await DeliverySender.findAll({
        where: {
          assigned_agent_id: deliveryAgent.id,
          status: { [Op.notIn]: ["rejected", "completed", "cancelled"] },
        },
      });

      if (preventingDeliveries.length > 0) {
        return errorResponse(
          res,
          "Cannot delete account. You have active delivery requests.",
          422
        );
      }
    }

    // Step 4. Check if user package is on delivery with agent
    const senderDeliveries = await DeliverySender.findAll({
      where: {
        user_id: userId,
        status: { [Op.notIn]: ["rejected", "completed", "cancelled"] },
      },
    });

    if (senderDeliveries.length > 0) {
      return errorResponse(
        res,
        "Cannot delete account. You have active delivery requests.",
        422
      );
    }

    // Step 5. Check if user is a delivery agent by air with deliveries preventing deletion
    const agentsByAir = await DeliveryAgentByAir.findAll({
      where: { user_id: userId },
      attributes: ["id"], // only fetch IDs for efficiency
    });

    if (agentsByAir.length > 0) {
      const agentIds = agentsByAir.map(agent => agent.id);

      const activeDeliveries = await DeliverySenderByAir.findAll({
        where: {
          assigned_agent_flight_id: { [Op.in]: agentIds },
          status: { [Op.notIn]: ["completed", "cancelled"] },
          booking_status: { [Op.in]: ["ongoing", "upcoming"] },
        },
      });

      if (activeDeliveries.length > 0) {
        return errorResponse(
          res,
          "Cannot delete account. You have active air delivery requests.",
          422
        );
      }
    }

    // Step 6. Check if user is a sending delivery by air with deliveries preventing deletion
    const activeSenderDeliveries = await DeliverySenderByAir.findAll({
      where: {
        user_id: userId,
        status: { [Op.notIn]: ["completed", "cancelled"] },
        booking_status: { [Op.in]: ["ongoing", "upcoming"] },
      },
    });

    if (activeSenderDeliveries.length > 0) {
      return errorResponse(
        res,
        "Cannot delete account. You have active air delivery requests.",
        422
      );
    }

    // Step 7. Soft delete user (assuming paranoid mode or using an `is_deleted` flag)
    await DeletedAccount.create({
      user_id: userId,
      delete_account_reason_id: reason_id,
      reason: reason,
      status: 'active'
    });

    // Step 8. Hard delete user
    await User.destroy({
      where: { id: userId }
    });

    return successResponse(res, { message: "User account deleted successfully" }, 200);

  } catch (error) {
    console.error("Error deleting user account:", error);
    return errorResponse(res, "Internal server error", 500);
  }
}


// ✅ TEST EMAIL FUNCTION (independent of signup)
async function testEmail(req, res) {
  try {
    const TESTsubject = "Test Email - Postmark SMTP Working";
    const TESTtext = `This is a test email from your API.`;
    const TESThtml = `<p>This is a <b>test email</b> from your API.</p>`;

    const recipient = req.body.email || "testssemail@yopmail.com";

    const TESTemailResponse = await sendEmail(
      recipient,
      TESTsubject,
      TESTtext,
      TESThtml
    );

    console.log("Test Email Response:", TESTemailResponse);

    return successResponse(res, {
      message: "Test email attempted. Check Postmark Activity.",
      result: TESTemailResponse
    }, 200);

  } catch (error) {
    console.error("Test Email Error:", error);
    return errorResponse(res, "Failed to send test email", 500);
  }
}


/**************** Create SumSub Access Token *************/
async function CreateSumSubAccessToken(req, res) {
  try {
    const userId = req.user.id;
    const levelName = req.query.levelName;
    if (!levelName) {
      return errorResponse(res, "Level name is required", 422);
    }
    const SUMSUB_APP_TOKEN = process.env.SUMSUBTOKEN;
    const SUMSUB_SECRET_KEY = process.env.SUMSUBSECRETKEY;
    const SUMSUB_BASE_URL = 'https://api.sumsub.com';

    const externalUserId = String(userId);

    const generateToken = async () => {
      const ts = Math.floor(Date.now() / 1000).toString();
      const method = 'POST';
      const uri = '/resources/accessTokens/sdk';
      const body = JSON.stringify({ userId: externalUserId, levelName: levelName });

      const signatureString = ts + method + uri + body;
      const signature = crypto
        .createHmac('sha256', SUMSUB_SECRET_KEY)
        .update(signatureString)
        .digest('hex');

      return await fetch(SUMSUB_BASE_URL + uri, {
        method: 'POST',
        headers: {
          'X-App-Token': SUMSUB_APP_TOKEN,
          'X-App-Access-Ts': ts,
          'X-App-Access-Sig': signature,
          'Content-Type': 'application/json',
        },
        body,
      });
    };

    let response = await generateToken();
    let data = await response.json();

    // If applicant is deactivated, attempt to reactivate and retry
    if (!response.ok && response.status === 404 && (data.description === 'Applicant is deactivated' || data.error === 'Applicant is deactivated')) {
      console.log(`SumSub: Applicant ${externalUserId} is deactivated. Attempting reactivation...`);

      const tsAct = Math.floor(Date.now() / 1000).toString();
      const methodAct = 'POST';
      const uriAct = `/resources/applicants/-;externalUserId=${externalUserId}/active`;

      const signatureActString = tsAct + methodAct + uriAct;
      const signatureAct = crypto
        .createHmac('sha256', SUMSUB_SECRET_KEY)
        .update(signatureActString)
        .digest('hex');

      const actResponse = await fetch(SUMSUB_BASE_URL + uriAct, {
        method: 'POST',
        headers: {
          'X-App-Token': SUMSUB_APP_TOKEN,
          'X-App-Access-Ts': tsAct,
          'X-App-Access-Sig': signatureAct,
        },
      });

      if (actResponse.ok) {
        console.log(`SumSub: Applicant ${externalUserId} reactivated successfully. Retrying token generation...`);
        response = await generateToken();
        data = await response.json();
      } else {
        const actData = await actResponse.json();
        console.error('SumSub: Failed to reactivate applicant:', actData);
        // Fall through to original error response
      }
    }

    if (!response.ok) {
      console.error('SumSub error response:', data);
      return errorResponse(res, data.description || data.error || 'Failed to generate SumSub access token', response.status);
    }

    return successResponse(res, {
      message: 'SumSub access token generated successfully',
      token: data.token,
      userId: data.userId,
    }, 200);

  } catch (error) {
    console.error('Error generating SumSub access token:', error);
    return errorResponse(res, 'Internal server error', 500);
  }
}


const FormData = require('form-data');

// ── SumSub API Helpers ───────────────────────────────────────────────────────
const SUMSUB_BASE_URL = 'https://api.sumsub.com';

/**
 * Generic SumSub API request for JSON endpoints.
 * Signing pattern matches the working CreateSumSubAccessToken function.
 */
async function sumsubRequest(method, path, body = null) {
  const ts = Math.floor(Date.now() / 1000).toString();

  // Build signature exactly like CreateSumSubAccessToken:
  // sign( ts + METHOD + path + body ) as a single concatenated string
  const bodyStr = body ? JSON.stringify(body) : '';
  const signatureString = ts + method.toUpperCase() + path + bodyStr;
  const signature = crypto
    .createHmac('sha256', process.env.SUMSUBSECRETKEY)
    .update(signatureString)
    .digest('hex');

  // DEBUG: log first 80 chars of signature string (remove after fix)
  console.log('[SumSub Debug] method:', method.toUpperCase(), '| path:', path);
  console.log('[SumSub Debug] signatureString:', signatureString.substring(0, 80) + '...');
  console.log('[SumSub Debug] token:', (process.env.SUMSUBTOKEN || '').substring(0, 20) + '...');
  console.log('[SumSub Debug] secret present:', !!process.env.SUMSUBSECRETKEY, '| length:', (process.env.SUMSUBSECRETKEY || '').length);

  const headers = {
    'X-App-Token': process.env.SUMSUBTOKEN,
    'X-App-Access-Ts': ts,
    'X-App-Access-Sig': signature,
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  };

  try {
    const response = await axios({
      method,
      url: SUMSUB_BASE_URL + path,
      data: bodyStr || undefined,
      headers,
    });
    return response.data;
  } catch (err) {
    const errorData = err.response?.data || {};
    const error = new Error(errorData.description || `SumSub API error: ${err.response?.status || err.message}`);
    error.status = err.response?.status || 500;
    error.details = errorData;
    throw error;
  }
}

/**
 * SumSub multipart upload.
 * - Uses form-data to correctly build multipart bytes via getBuffer()
 * - Signs those exact bytes
 * - Sends via native https for byte-perfect transmission (no axios transforms)
 */
function sumsubMultipartRequest(path, form) {
  return new Promise((resolve, reject) => {
    const rawBody = form.getBuffer();
    const formHeaders = form.getHeaders();
    const ts = Math.floor(Date.now() / 1000).toString();

    const signature = crypto
      .createHmac('sha256', process.env.SUMSUBSECRETKEY)
      .update(ts + 'POST' + path)
      .update(rawBody)
      .digest('hex');

    const headers = {
      ...formHeaders,
      'X-App-Token': process.env.SUMSUBTOKEN,
      'X-App-Access-Ts': ts,
      'X-App-Access-Sig': signature,
      'Accept': 'application/json',
      'Content-Length': rawBody.length,
    };

    console.log('[SumSub Multipart] Content-Type:', headers['content-type']);
    console.log('[SumSub Multipart] Body size:', rawBody.length);
    console.log('[SumSub Multipart] Body head:', rawBody.slice(0, 300).toString());

    const req = require('https').request(
      { method: 'POST', hostname: 'api.sumsub.com', path, headers },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          let parsed;
          try { parsed = JSON.parse(data); } catch (e) { parsed = { description: data }; }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            console.error('[SumSub Multipart] Error:', JSON.stringify(parsed));
            const error = new Error(parsed.description || `SumSub upload error ${res.statusCode}`);
            error.status = res.statusCode;
            error.details = parsed;
            reject(error);
          }
        });
      }
    );
    req.on('error', (err) => { console.error('[SumSub Multipart] Req error:', err); reject(err); });
    req.write(rawBody);
    req.end();
  });
}


/**
 * Build a form-data object for SumSub document upload.
 */
function buildSumSubForm(idDocType, side, country, fileBuffer, mimeType) {
  const metadata = {
    idDocType,
    country: country.trim().toUpperCase(),
  };

  if (idDocType !== 'PASSPORT' && side) {
    metadata.idDocSubType = side;
  }

  const form = new FormData();

  // metadata MUST come first
  form.append('metadata', JSON.stringify(metadata), {
    contentType: 'application/json',
  });

  // content second
  form.append('content', fileBuffer, {
    filename: 'file.jpg',
    contentType: mimeType || 'image/jpeg',
    knownLength: fileBuffer.length,
  });

  return form;
}

async function verifyGovtSumSubId(req, res) {
  try {
    const userId = req.user.id;
    const { govt_id_type, country } = req.body;

    // ── 1. Basic validations ─────────────────
    if (!govt_id_type) {
      return errorResponse(res, 'Govt Id Type is required', 422);
    }
    if (!country || country.trim().length !== 3) {
      return errorResponse(res, 'Country is required (3-letter ISO code, e.g. NGA, USA)', 422);
    }

    const frontFile = req.files?.govt_id_front_image?.[0];
    const backFile = req.files?.govt_id_back_image?.[0];

    if (!frontFile) {
      return errorResponse(res, 'ID front image is required', 422);
    }

    // Passports only need the front image
    const isPassport = govt_id_type.toLowerCase().includes('passport');
    if (!isPassport && !backFile) {
      return errorResponse(res, 'Back ID image is required for this ID type', 422);
    }

    // ── 2. Fetch User ────────────────────────
    const user = await User.findByPk(userId);
    if (!user) return errorResponse(res, 'User not found', 404);

    // ── 3. Step 1: Create/Get SumSub Applicant 
    const externalUserId = String(userId);
    let applicantId;

    try {
      const applicant = await sumsubRequest('POST', '/resources/applicants?levelName=id-and-liveness', { externalUserId });
      applicantId = applicant.id;
    } catch (err) {
      if (err.status === 409) {
        const existing = await sumsubRequest('GET', `/resources/applicants/-;externalUserId=${externalUserId}/one`);
        applicantId = existing.id;
      } else {
        throw err;
      }
    }

    // ── 4. Upload to Cloudinary (our storage) ─
    const uploadToCloudinary = (fileBuffer) =>
      new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: 'govt_ids' },
          (err, result) => (err ? reject(err) : resolve(result.secure_url))
        ).end(fileBuffer);
      });

    const cloudinaryTasks = [uploadToCloudinary(frontFile.buffer)];
    if (backFile) cloudinaryTasks.push(uploadToCloudinary(backFile.buffer));

    const [frontUrl, backUrl] = await Promise.all(cloudinaryTasks);

    // ── 5. Step 2 & 3: Upload to SumSub ──────
    // idDocType values MUST match SumSub's official enum exactly:
    // https://developers.sumsub.com/api-reference/#uploading-a-document
    const docTypeMap = {
      passport: 'PASSPORT',
      id_card: 'ID_CARD',
      national_id: 'ID_CARD',
      driver_license: 'DRIVERS',
      driving_license: 'DRIVERS',
      drivers_license: 'DRIVERS',
      residence_permit: 'RESIDENCE_PERMIT',
      utility_bill: 'UTILITY_BILL',
    };
    const idDocType = docTypeMap[govt_id_type.toLowerCase().replace(/[\s-]+/g, '_')] || 'ID_CARD';
    const uploadPath = `/resources/applicants/${applicantId}/info/idDoc`;

    // Front side upload
    const frontForm = buildSumSubForm(idDocType, isPassport ? null : 'FRONT_SIDE', country, frontFile.buffer, frontFile.mimetype);
    await sumsubMultipartRequest(uploadPath, frontForm);

    // Back side upload (if provided)
    if (backFile) {
      const backForm = buildSumSubForm(idDocType, 'BACK_SIDE', country, backFile.buffer, backFile.mimetype);
      await sumsubMultipartRequest(uploadPath, backForm);
    }

    // ── 6. Update Local Database ─────────────
    await user.update({
      govt_id_type,
      govt_id_front_image: frontUrl,
      govt_id_back_image: backUrl || null,
      govt_id_status: 'under_review',
      govt_id_rejection_reason: null,
    });

    return successResponse(res, {
      message: 'Govt ID submitted for verification successfully',
      govt_id_front_image: frontUrl,
      govt_id_back_image: backUrl || null,
    }, 200);

  } catch (err) {
    console.error('verifyGovtSumSubId error:', err);
    return errorResponse(res, err.message || 'Verification submission failed', err.status || 500);
  }
}
module.exports = {
  signUp,
  resendOtp,
  verifyUser,
  login,
  resetPassword,
  changePassword,
  logout,
  getProfile,
  getProfileById,
  editProfile,
  registerORLoginUsingGoogle,
  registerORLoginUsingApple,
  verifyGovtId,
  deleteAllUnuploadedImagesFromCloudinary,
  changeUserLocation,
  createCarListingStripeAccount,
  createCarrierDeliveryStripeAccount,
  getCarListingAccountStatus,
  getCarrierDeliveryAccountStatus,
  generateCarListingAccountLink,
  generateCarrierDeliveryAccountLink,
  generateCarListingAccountLinkWithCustomUrls,
  generateCarrierDeliveryAccountLinkWithCustomUrls,
  handleStripeConnectRedirect,
  handleStripeConnectRefresh,
  allAirportData,
  uploadGovtPassportImage,
  updateUserGovtPassport,
  deleteUserAccount,
  allNotification,
  allDeleteReason,
  helpAndSupport,
  testEmail,
  CreateSumSubAccessToken,
  verifyGovtSumSubId,
};
