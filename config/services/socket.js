"use strict";

const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");

const {
  User,
  DeliverySender,
  DeliveryBids,
  DeliveryAgent,
  DeliverySenderPackageImage,
  UnuploadedImage,
  CommissionPercentage,
  DeliverAgentLocationTracking,
  Admin,
} = require("../../models");
const StripeService = require("./stripeServices");

let ioInstance = null;

function extractToken(socket) {
  const header =
    socket.handshake.headers && socket.handshake.headers.authorization;
  const authToken = socket.handshake.auth && socket.handshake.auth.token;
  let token = authToken || header || "";
  if (token.startsWith("Bearer ")) token = token.replace("Bearer ", "");
  return token;
}

function attachHandlers(socket, userId) {
  if (socket.attached) return; // 👈 prevent double attachment
  socket.attached = true;

  // Agent goes online/offline
  socket.on("delivery:agent_online", async (payload, ack) => {
    try {
      const { status } = payload || {};

      // Check if user is a delivery agent
      const deliveryAgent = await DeliveryAgent.findOne({
        where: {
          user_id: userId,
          status: "active",
        },
      });

      if (!deliveryAgent) {
        return (
          ack &&
          ack({ ok: false, error: "User is not a registered delivery agent" })
        );
      }

      if (status == "1") {
        await User.update({ is_agent_online: "1" }, { where: { id: userId } });
        // Only join if not already in the room
        if (!socket.rooms.has("agents")) {
          console.log(`Agent ${userId} already in agents room, skipping join.`);
          socket.join("agents");
        }
        console.log(`Agent ${userId} went online.`);
      } else {
        await User.update({ is_agent_online: "0" }, { where: { id: userId } });
        socket.leave("agents");
        console.log(`Agent ${userId} went offline.`);
      }

      const onlineCount = await User.count({
        where: {
          is_agent_online: "1",
          wants_to_deliver_package: "1",
        },
      });

      ack && ack({ ok: true, online_agents_count: onlineCount });
    } catch (error) {
      console.error("Error in agent_online event:", error);
      ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Emit to online agents and create pending bids (separate trigger)
  socket.on("delivery:request_to_online_agent", async (payload, ack) => {
    try {
      const { delivery_sender_id } = payload || {};
      if (!delivery_sender_id) {
        return (
          ack && ack({ ok: false, error: "delivery_sender_id is required" })
        );
      }

      const deliverySender = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["id", "name", "profileimage"],
          },
        ],
      });

      if (!deliverySender) {
        return ack && ack({ ok: false, error: "Delivery Sender not found" });
      }

      try {
        const onlineAgents = await getOnlineAgents();

        if (onlineAgents.length > 0) {
          // Create a Set to track processed agents to avoid duplicates
          const processedAgents = new Set();

          for (const agentUserId of onlineAgents) {
            // Skip if already processed
            if (processedAgents.has(agentUserId)) {
              continue;
            }
            processedAgents.add(agentUserId);

            // 🔎 Check if a bid already exists for this agent + delivery
            let deliveryBidData = await DeliveryBids.findOne({
              where: {
                user_id: agentUserId,
                delivery_sender_id,
              },
            });

            if (deliveryBidData) {
              // ✅ Update instead of creating duplicate
              await deliveryBidData.update({
                sender_id: deliverySender.user_id,
                bid_amount: deliverySender.offer_fare_amount,
                status: "pending",
              });
            } else {
              // ✅ Create new if none exists
              deliveryBidData = await DeliveryBids.create({
                user_id: agentUserId,
                delivery_sender_id,
                sender_id: deliverySender.user_id,
                bid_amount: deliverySender.offer_fare_amount,
                status: "pending",
              });
            }

            // 🎯 Emit request to agent using ioInstance.to() to ensure proper targeting
            // Check if agent already has a pending bid for this delivery to prevent duplicates
            const existingPendingBid = await DeliveryBids.findOne({
              where: {
                user_id: agentUserId,
                delivery_sender_id,
                status: "pending",
              },
            });

            if (
              existingPendingBid &&
              existingPendingBid.id !== deliveryBidData.id
            ) {
              console.log(
                `⚠️ Agent ${agentUserId} already has pending bid ${existingPendingBid.id} for delivery ${delivery_sender_id} - skipping emission`
              );
              continue; // Skip this agent to prevent duplicate emissions
            }

            // Emit to the specific user room (this will go to all sockets of this user)
            ioInstance.to(`user:${agentUserId}`).emit("delivery:new_request", {
              bid_id: deliveryBidData.id,
              delivery_sender_id,
              sender_user_id: deliverySender.user_id,
              pickup_from_address: deliverySender.pickup_from_address,
              deliver_to_address: deliverySender.deliver_to_address,
              offer_fare_amount:
                deliverySender.offer_fare_amount != null
                  ? String(deliverySender.offer_fare_amount)
                  : null,
              sender_name: deliverySender.sender?.name || null,
              sender_profileimage: deliverySender.sender?.profileimage || null,
            });

            console.log(
              `📦 delivery:new_request sent to agent ${agentUserId} (bid: ${
                deliveryBidData.id
              }) at ${new Date().toISOString()}`
            );
          }
        }

        return (
          ack && ack({ ok: true, online_agents_count: onlineAgents.length })
        );
      } catch (emitErr) {
        console.error("Socket emit error (broadcast_request):", emitErr);
        return ack && ack({ ok: false, error: "broadcast_failed" });
      }
    } catch (error) {
      console.error("delivery:broadcast_request error:", error);
      return ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Agent accepts a delivery request (places a bid)
  socket.on("delivery:agent_accept", async (payload, ack) => {
    try {
      const { delivery_sender_id, bid_amount, bid_id, status } = payload || {};
      if (!delivery_sender_id)
        return (
          ack && ack({ ok: false, error: "delivery_sender_id is required" })
        );

      // Ensure delivery request exists
      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
      });
      if (!request)
        return ack && ack({ ok: false, error: "Delivery request not found" });

      // Update a pending bid for this agent
      const bid = await DeliveryBids.findOne({
        where: {
          id: bid_id,
          delivery_sender_id,
          user_id: userId,
          status: "pending",
        },
        include: [
          {
            model: DeliveryAgent,
            as: "deliveryAgentDetails",
            include: [
              {
                model: User,
                as: "user",
                attributes: ["id", "name", "profileimage"],
              },
            ],
          },
        ],
      });

      if (!bid) {
        return (
          ack && ack({ ok: false, error: "Bid not found or already processed" })
        );
      }
      if (status === "accepted" && bid_amount) {
        bid.bid_amount = bid_amount;
      }
      bid.status = status === "accepted" ? "in_progress" : "rejected";
      await bid.save();

      // const pendingCount = await DeliveryBids.count({ where: { delivery_sender_id, status: 'pending' } });
      // ioInstance.to(`user:${request.user_id}`).emit('delivery:accept_count', { delivery_sender_id, pending_count: pendingCount });

      ioInstance
        .to(`user:${request.user_id}`)
        .emit("delivery:accept_by_agent", {
          bid_id: bid.id,
          delivery_sender_id,
          bid_amount: bid_amount != null ? String(bid_amount) : null,
          agent_name: bid?.deliveryAgentDetails?.user?.name || null,
          agent_profileimage:
            bid?.deliveryAgentDetails?.user?.profileimage || null,
        });
      ack && ack({ ok: true });
    } catch (error) {
      ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Agent rejects a delivery request
  socket.on("delivery:agent_reject", async (payload, ack) => {
    try {
      const { delivery_sender_id, bid_id } = payload || {};
      if (!delivery_sender_id)
        return (
          ack && ack({ ok: false, error: "delivery_sender_id is required" })
        );
      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["id", "name", "profileimage"],
          },
        ],
      });
      if (!request)
        return ack && ack({ ok: false, error: "Delivery request not found" });
      // Mark any existing bid as cancelled
      await DeliveryBids.update(
        { status: "rejected" },
        { where: { id: bid_id } }
      );
      const pendingCount = await DeliveryBids.count({
        where: { delivery_sender_id, status: "pending" },
      });

      ioInstance
        .to(`user:${request.user_id}`)
        .emit("delivery:reject_by_agent", { delivery_sender_id });

      ack && ack({ ok: true });
    } catch (error) {
      ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Sender chooses an agent's bid
  socket.on("delivery:sender_select_agent", async (payload, ack) => {
    try {
      const { delivery_sender_user_id, bid_id, status } = payload || {};

      if (!bid_id || !status) {
        return (
          ack && ack({ ok: false, error: "bid_id and status are required" })
        );
      }

      if (!["accepted", "rejected"].includes(status)) {
        return (
          ack &&
          ack({
            ok: false,
            error: "Invalid status. Must be accepted or rejected",
          })
        );
      }

      // Ensure delivery request exists
      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_user_id },
      });
      if (!request)
        return ack && ack({ ok: false, error: "Delivery request not found" });

      // Find the bid currently in progress
      const bid = await DeliveryBids.findOne({
        where: {
          id: bid_id,
          status: "in_progress",
        },
      });

      if (!bid) {
        return (
          ack && ack({ ok: false, error: "Bid not found or already processed" })
        );
      }

      const deliveryAgent = await DeliveryAgent.findOne({
        where: {
          user_id: bid.user_id,
          status: "active",
        },
      });

      // deliveryAgent.
      let generatedOtp = null;

      // console.log('Selected Bid:', request);
      // console.log('Selected Bid:', request.user_id);
      if (status == "accepted") {
        // Generate OTP
        generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();

        // Update delivery sender
        const [updatedCount] = await DeliverySender.update(
          {
            status: "accepted",
            assigned_agent_id: deliveryAgent.id,
            otp: generatedOtp,
          },
          {
            where: {
              id: bid.delivery_sender_id,
              user_id: request.user_id,
              status: "pending",
            },
          }
        );

        await User.update(
          {
            is_on_delivery: "1",
          },
          {
            where: {
              id: deliveryAgent.user_id
            },
          }
        );

        if (!updatedCount) {
          return (
            ack &&
            ack({ ok: false, error: "Delivery not found or already processed" })
          );
        }

        // Reject all other bids for this delivery
        await DeliveryBids.update(
          { status: "rejected" },
          {
            where: {
              delivery_sender_id: bid.delivery_sender_id,
              id: { [Op.ne]: bid_id },
              status: { [Op.in]: ["pending", "in_progress"] },
            },
          }
        );

        // Notify agent + sender
        ioInstance.to(`user:${bid.user_id}`).emit("delivery:accept_by_sender", {
          delivery_sender_id: bid.delivery_sender_id,
          otp: generatedOtp,
        });

        ioInstance
          .to(`user:${bid.sender_id}`)
          .emit("delivery:selected_confirmation", {
            delivery_sender_id: bid.delivery_sender_id,
            agent_user_id: bid.user_id,
            otp: generatedOtp,
          });
      }

      // Update the chosen bid's final status
      bid.status = status;
      await bid.save();

      return (
        ack && ack({ ok: true, message: `Bid ${status} successfully`, bid })
      );
    } catch (error) {
      console.error(error);
      return ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Sender Reject an agent's bid
  socket.on("delivery:sender_reject_agent", async (payload, ack) => {
    try {
      const { bid_id } = payload || {};

      if (!bid_id) {
        return ack && ack({ ok: false, error: "bid_id are required" });
      }

      // Find the bid currently in progress
      const bid = await DeliveryBids.findOne({
        where: {
          id: bid_id,
          // status: "pending",
          status: { [Op.in]: ["pending", "in_progress"] },

        },
      });

      if (!bid) {
        return (
          ack && ack({ ok: false, error: "Bid not found or already processed" })
        );
      }

      // Update the chosen bid's final status
      bid.status = "rejected";
      await bid.save();

      // Notify agent + sender
      ioInstance.to(`user:${bid.user_id}`).emit("delivery:reject_by_sender", {
        delivery_sender_id: bid.delivery_sender_id,
        bid_id,
      });

      return (
        ack && ack({ ok: true, message: `Bid Rejected successfully`, bid })
      );
    } catch (error) {
      console.error(error);
      return ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Agent starts a delivery request by verifying OTP
  socket.on("delivery:start_by_otp", async (payload, ack) => {
    try {
      const { delivery_sender_id, otp, public_id, bid_id } = payload || {};

      // Validate required fields
      if (!delivery_sender_id) {
        return ack?.({ ok: false, error: "delivery_sender_id is required" });
      }
      if (!otp) {
        return ack?.({ ok: false, error: "otp is required" });
      }
      if (!public_id) {
        return ack?.({ ok: false, error: "Delivery Image is required" });
      }

      // Find the bid currently in progress
      const bid = await DeliveryBids.findOne({
        where: {
          id: bid_id,
          status: "accepted",
        },
      });

      if (!bid) {
        return (
          ack && ack({ ok: false, error: "Bid not found or already processed" })
        );
      }

      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
        include: [
          {
            model: DeliveryAgent,
            as: "deliveryAgent",
            include: [
              {
                model: User,
                as: "user",
                attributes: ["id", "name", "stripe_account_id"],
              },
            ],
          },
        ],
      });

      if (!request) {
        return ack?.({ ok: false, error: "Delivery request not found" });
      }

      if (request.otp !== otp) {
        return ack?.({ ok: false, error: "Invalid OTP" });
      }

      // Generate new OTP for delivery completion
      const deliveryOtp = Math.floor(1000 + Math.random() * 9000).toString();

      // Handle image
      let image = null;
      const unuploadedImage = await UnuploadedImage.findOne({
        where: { public_id },
      });
      if (unuploadedImage) {
        image = unuploadedImage.image;
        await UnuploadedImage.destroy({ where: { public_id } });
      }

      // Update request
      request.status = "in_progress";
      request.otp = deliveryOtp; // Set new OTP for delivery completion
      request.delivery_start_image = image;

      await request.save();

      await UnuploadedImage.destroy({
        where: {
          public_id: public_id,
        },
      });

      // Send OTP email to delivery email address
      if (request.deliver_email_id) {
        try {
          const sendEmail = require("./emailServices");
          const emailSubject = "Delivery OTP - Your Package is on the way!";
          const emailText = `Your delivery OTP is: ${deliveryOtp}\n\nThis OTP will be required when the delivery agent arrives at the destination to complete the delivery.\n\nPlease keep this OTP safe and share it with the delivery agent upon arrival.`;
          const emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #333;">🚚 Delivery OTP</h2>
              <p>Your package is on the way!</p>
              <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                <h1 style="color: #007bff; font-size: 32px; margin: 0;">${deliveryOtp}</h1>
                <p style="margin: 10px 0 0 0; color: #666;">Your Delivery OTP</p>
              </div>
              <p><strong>Important:</strong> This OTP will be required when the delivery agent arrives at the destination to complete the delivery.</p>
              <p>Please keep this OTP safe and share it with the delivery agent upon arrival.</p>
              <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
              <p style="color: #666; font-size: 12px;">This is an automated message from your delivery service.</p>
            </div>
          `;

          const emailResult = await sendEmail(
            request.deliver_email_id,
            emailSubject,
            emailText,
            emailHtml
          );

          if (emailResult.success) {
            console.log(
              `📧 OTP email sent successfully to ${request.deliver_email_id} for delivery ${delivery_sender_id}`
            );
          } else {
            console.error(
              `❌ Failed to send OTP email to ${request.deliver_email_id}:`,
              emailResult.message
            );
          }
        } catch (emailError) {
          console.error("Error sending OTP email:", emailError);
        }
      } else {
        console.warn(
          `⚠️ No delivery email address found for delivery ${delivery_sender_id}`
        );
      }

      // Acknowledge success first
      ack?.({
        ok: true,
        message:
          "Delivery OTP verified successfully. Your package is on the way.",
      });

      // Notify user
      ioInstance
        .to(`user:${request.user_id}`)
        .emit("delivery:otp_verified_for_sender", {
          delivery_sender_id,
          bid_id,
        });
      // Notify Agent
      ioInstance
        .to(`user:${request.deliveryAgent.user.id}`)
        .emit("delivery:otp_verified_for_agent", {
          delivery_sender_id,
          bid_id,
        });

      // Immediate charge from sender using saved payment method (from SetupIntent default)
      try {
        const senderUser = await User.findByPk(request.user_id);
        const StripeService = require("./stripeServices");
        const customerId = await StripeService.ensureCustomer(senderUser);
        const amountCents = Math.round((Number(bid.bid_amount) || 0) * 100);
        const payment_method_id = request?.payment_method_id ?? null;

        if (amountCents > 0) {
          const pi = await StripeService.chargeCustomerOffSession(
            customerId,
            amountCents,
            payment_method_id,
            {
              purpose: "delivery_bid_charge",
              delivery_sender_id: bid.delivery_sender_id.toString(),
              bid_id: bid.id.toString(),
              agent_user_id: bid.user_id.toString(),
              sender_user_id: request.user_id.toString(),
            }
          );
          ioInstance
            .to(`user:${request.user_id}`)
            .emit("delivery:payment_charged", {
              delivery_sender_id: bid.delivery_sender_id,
              amount: amountCents,
              payment_intent_id: pi.id,
              status: pi.status,
            });
        }
      } catch (chargeErr) {
        console.error("Immediate charge failed:", chargeErr);
        ioInstance
          .to(`user:${request.user_id}`)
          .emit("delivery:payment_failed", {
            delivery_sender_id: bid.delivery_sender_id,
            error: chargeErr?.message || "charge_failed",
          });
      }
    } catch (error) {
      console.error("Error in delivery:start_by_otp:", error);
      ack?.({ ok: false, error: "internal_error" });
    }
  });

  // Agent completes a delivery request by verifying OTP
  socket.on("delivery:complete_by_otp", async (payload, ack) => {
    try {
      const { delivery_sender_id, otp, public_id } = payload || {};

      // Validate required fields
      if (!delivery_sender_id) {
        return ack?.({ ok: false, error: "delivery_sender_id is required" });
      }
      if (!otp) {
        return ack?.({ ok: false, error: "otp is required" });
      }
      if (!public_id) {
        return ack?.({
          ok: false,
          error: "delivery_complete_image is required",
        });
      }

      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["id", "name", "profileimage"],
          },
          {
            model: DeliveryAgent,
            as: "deliveryAgent",
            include: [
              {
                model: User,
                as: "user",
                attributes: ["id", "name", "stripe_account_id","is_on_delivery"],
              },
            ],
          },
        ],
      });
      if (!request) {
        return ack?.({ ok: false, error: "Delivery request not found" });
      }

      if (request.otp != otp) {
        return ack?.({ ok: false, error: "Invalid OTP" });
      }

      // Handle image
      let image = null;
      const unuploadedImage = await UnuploadedImage.findOne({
        where: { public_id },
      });
      if (unuploadedImage) {
        image = unuploadedImage.image;
        await UnuploadedImage.destroy({ where: { public_id } });
      }
      // Update request
      request.status = "completed";
      request.otp = null; // clear OTP after use
      request.delivery_complete_image = image;
      await request.save();

      // Process payment transfer to delivery agent
      try {
        if (
          request.deliveryAgent
        ) {

          if (request.deliveryAgent.user) {
            await request.deliveryAgent.user.update({ is_on_delivery: '0' });
          } else if (request.deliveryAgent.user_id) {
            await User.update(
              { is_on_delivery: '0' },
              { where: { id: request.deliveryAgent.user_id } }
            );
          }
          // Get commission percentage
          const commissionConfig = await CommissionPercentage.findOne();
          const commissionPercentage = commissionConfig
            ? parseFloat(commissionConfig.package_delivery)
            : 5.0; // Default 5%

          // Calculate commission from offer fare amount
          const offerFareAmount = parseFloat(request.offer_fare_amount) || 0;
          const commissionCalculation = StripeService.calculateCommission(
            offerFareAmount,
            commissionPercentage
          );

          // Calculate amount to transfer to agent (offer_fare_amount - commission)
          const transferAmount = Math.round(
            commissionCalculation.amountAfterCommission * 100
          ); // Convert to cents

          // Transfer funds to delivery agent
          await StripeService.transferToCarOwner(
            transferAmount,
            'null',
            {
              delivery_sender_id: delivery_sender_id.toString(),
              transfer_type: "delivery_payment",
              commission_deducted:
                commissionCalculation.commissionAmount.toString(),
              original_amount: offerFareAmount.toString(),
            },
            {
              userId: request.deliveryAgent.user_id,
              transfer_type: "delivery_payment",
              bookingId: delivery_sender_id,
              booking_type: "DeliverySender",
              metadata: {
                commission_percentage: commissionPercentage,
                original_amount: offerFareAmount,
                commission_amount: commissionCalculation.commissionAmount,
                transfer_amount: commissionCalculation.amountAfterCommission,
              },
            }
          );

          console.log(
            `Payment transfer successful for delivery ${delivery_sender_id}: $${commissionCalculation.amountAfterCommission} transferred to agent ${request.deliveryAgent.user_id}`
          );
        } else {
          console.warn(
            `No Stripe account found for delivery agent in delivery ${delivery_sender_id}`
          );
        }
      } catch (transferError) {
        console.error("Error processing payment transfer:", transferError);
        // Don't fail the delivery completion if transfer fails
        // The transfer can be retried manually later
      }

      // Acknowledge success
      ack?.({
        ok: true,
        message: "Delivery completed successfully. Thank you!",
      });

      // Notify user
      ioInstance
        .to(`user:${request.user_id}`)
        .emit("delivery:completed_for_sender", {
          delivery_sender_id,
        });

      // Notify Agent
      ioInstance
        .to(`user:${request.deliveryAgent.user.id}`)
        .emit("delivery:completed_for_agent", {
          delivery_sender_id,
        });
    } catch (error) {
      console.error("Error in delivery:complete_by_otp:", error);
      ack?.({ ok: false, error: "internal_error" });
    }
  });

  // Sender cancels a delivery request
  socket.on("delivery:sender_cancel_package", async (payload, ack) => {
    try {
      const { delivery_sender_id } = payload || {};

      if (!delivery_sender_id) {
        return (
          ack && ack({ ok: false, error: "delivery_sender_id is required" })
        );
      }

      const request = await DeliverySender.findOne({
        where: { id: delivery_sender_id },
        include: [
          {
            model: User,
            as: "sender",
            attributes: ["id", "name", "profileimage"],
          },
          {
            model: DeliveryAgent,
            as: "deliveryAgent",
            include: [
              {
                model: User,
                as: "user",
                attributes: ["id", "name"],
              },
            ],
          },
        ],
      });
      if (!request) {
        return ack && ack({ ok: false, error: "Delivery request not found" });
      }

      if (request.status === "in_progress") {
        return ack && ack({ ok: false, error: "Delivery already In Progress" });
      }

      if (request.status === "completed") {
        return ack && ack({ ok: false, error: "Delivery already completed" });
      }

      if (request.status === "cancelled") {
        return ack && ack({ ok: true, message: "Delivery already cancelled" });
      }

      request.status = "cancelled";
      await request.save();

      // Cancel all related bids that are not terminal yet
      await DeliveryBids.update(
        { status: "cancelled" },
        {
          where: {
            delivery_sender_id,
            status: { [Op.in]: ["pending", "in_progress", "accepted"] },
          },
        }
      );

      ack &&
        ack({ ok: true, message: "Delivery request cancelled successfully" });

      // Notify sender
      console.log(
        `📤 Emitting delivery:cancelled_for_sender to user:${request.user_id} for delivery:${delivery_sender_id}`
      );
      ioInstance
        .to(`user:${request.user_id}`)
        .emit("delivery:cancelled_for_sender", { delivery_sender_id });

      // Notify assigned agent if any
      if (
        request.assigned_agent_id &&
        request.deliveryAgent &&
        request.deliveryAgent.user
      ) {
        console.log(
          `📤 Emitting delivery:cancelled_for_agent to user:${request.deliveryAgent.user.id} for delivery:${delivery_sender_id}`
        );
        ioInstance
          .to(`user:${request.deliveryAgent.user.id}`)
          .emit("delivery:cancelled_for_agent", { delivery_sender_id });
      } else {
        console.log(
          `⚠️ No assigned agent found for delivery:${delivery_sender_id}`
        );
      }
    } catch (error) {
      console.error("Error in delivery:sender_cancel_package:", error);
      ack && ack({ ok: false, error: "internal_error" });
    }
  });

  // Sender cancels before accepts a delivery request
  socket.on("delivery:sender_cancel_package_before_accept", async (payload, ack) => {
      try {
        const { delivery_sender_id } = payload || {};

        if (!delivery_sender_id) {
          return (
            ack && ack({ ok: false, error: "delivery_sender_id is required" })
          );
        }

        const request = await DeliverySender.findOne({
          where: { id: delivery_sender_id },
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["id", "name", "profileimage"],
            },
          ],
        });
        if (!request) {
          return ack && ack({ ok: false, error: "Delivery request not found" });
        }

        if (request.status === "in_progress") {
          return (
            ack && ack({ ok: false, error: "Delivery already In Progress" })
          );
        }

        if (request.status === "completed") {
          return ack && ack({ ok: false, error: "Delivery already completed" });
        }

        if (request.status === "cancelled") {
          return (
            ack && ack({ ok: true, message: "Delivery already cancelled" })
          );
        }

        request.status = "cancelled";
        await request.save();

        const deliveryBids = await DeliveryBids.findAll({
          where: {
            delivery_sender_id,
            status: { [Op.in]: ["pending", "in_progress", "accepted"] },
          },
        });

        for (const deliveryBidData of deliveryBids) {
          ioInstance
            .to(`user:${deliveryBidData.user_id}`)
            .emit("delivery:package_cancelled_by_sender_to_all_agent", {
              bid_id: deliveryBidData.id,
              delivery_sender_id,
            });

          console.log(
            `📦 delivery:package_cancelled_by_sender_to_all_agent sent to agent ${
              deliveryBidData.user_id
            } (bid: ${deliveryBidData.id}) at ${new Date().toISOString()}`
          );
        }

        // Bulk update all bids to cancelled in one query
        await DeliveryBids.update(
          { status: "cancelled" },
          {
            where: {
              delivery_sender_id,
              status: { [Op.in]: ["pending", "in_progress", "accepted"] },
            },
          }
        );

        ack &&
          ack({ ok: true, message: "Delivery request cancelled successfully" });

        // Notify sender
        console.log(
          `📤 Emitting delivery:cancelled_for_sender to user:${request.user_id} for delivery:${delivery_sender_id}`
        );

        ioInstance
          .to(`user:${request.user_id}`)
          .emit("delivery:cancelled_for_sender", { delivery_sender_id });
      } catch (error) {
        console.error("Error in delivery:sender_cancel_package:", error);
        ack && ack({ ok: false, error: "internal_error" });
      }
    }
  );

  // Update delivery agent's current location
  socket.on("delivery:agent_current_location", async (payload, ack) => {
    try {
      const {
        delivery_agent_id,
        current_latitude,
        current_longitude,
        is_on_delivery,
        delivery_sender_id,
        location_type,
      } = payload || {};

      if (!delivery_agent_id) {
        return ack?.({ ok: false, error: "Delivery Agent Id is required" });
      }

      if (current_latitude === undefined || current_longitude === undefined) {
        return ack?.({
          ok: false,
          error: "Latitude and Longitude are required",
        });
      }

      // If agent is on delivery, delivery_sender_id must be provided
      if (is_on_delivery == "1" && !delivery_sender_id) {
        return ack?.({
          ok: false,
          error: "Delivery Sender Id is required when on delivery",
        });
      }

      // console.log('Received delivery:agent_current_location:', payload);

      const agent = await DeliveryAgent.findOne({
        where: { id: delivery_agent_id, status: "active" },
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "profileimage"],
          },
        ],
      });

      if (!agent) {
        return ack?.({
          ok: false,
          error: "Delivery Agent not found or inactive",
        });
      }

      agent.current_latitude = current_latitude;
      agent.current_longitude = current_longitude;
      await agent.save();


      // Track delivery location if agent is currently on delivery
      if (is_on_delivery == "1") {
        await DeliverAgentLocationTracking.create({
          delivery_agent_id,
          delivery_sender_id,
          latitude: current_latitude,
          longitude: current_longitude,
          location_type,
        });

        // Get delivery sender details to emit to user
        const deliverySender = await DeliverySender.findOne({
          where: { id: delivery_sender_id },
          include: [
            {
              model: User,
              as: "sender",
              attributes: ["id", "name"],
            },
          ],
        });

        if (deliverySender) {
          // Emit location update to the user (sender)
          ioInstance
            .to(`user:${deliverySender.user_id}`)
            .emit("delivery:agent_location_update", {
              delivery_sender_id,
              agent_user_id: agent.user_id,
              agent_name: agent.user?.name || null,
              agent_profileimage: agent.user?.profileimage || null,
              current_latitude,
              current_longitude,
              timestamp: new Date().toISOString(),
            });

          // Emit location update to the agent (for confirmation/acknowledgment)
          ioInstance
            .to(`user:${agent.user_id}`)
            .emit("delivery:location_update_sent", {
              delivery_sender_id,
              current_latitude,
              current_longitude,
              timestamp: new Date().toISOString(),
            });

          // Emit location update to all connected admins tracking this agent
          const adminNamespace = ioInstance.of("/admin");
          if (typeof global.trackingMap === "undefined") {
            global.trackingMap = new Map();
          }
          const adminSockets = global.trackingMap.get(agent.id);
          if (adminSockets && adminSockets.size > 0) {
            adminSockets.forEach((adminSocketId) => {
              adminNamespace.to(adminSocketId).emit("agent:location", {
                agentId: agent.id,
                lat: current_latitude,
                lng: current_longitude,
                is_on_delivery,
                delivery_sender_id,
                location_type,
                timestamp: new Date().toISOString(),
              });
            });
            console.log(
              `� Sent live location to admins tracking agent ${agent.id}:`,
              Array.from(adminSockets)
            );
          } else {
            console.log(
              `📡 No admins tracking agent ${agent.id} for live location update.`
            );
          }

          console.log(
            `� Location update emitted to user ${deliverySender.user_id}, agent ${agent.user_id}, and all tracking admins for delivery ${delivery_sender_id}`
          );
        }
      }

      return ack?.({
        ok: true,
        message: "Delivery Agent location updated successfully",
      });
    } catch (error) {
      console.error("Error in delivery:agent_current_location:", error);
      return ack?.({ ok: false, error: "internal_error" });
    }
  });
}
/******************************
 * ROOT NAMESPACE (for agents/cars) - UPDATED & DB-PERSISTENT
 ******************************/
// --- Updated initRootNamespace function ---
function initRootNamespace(ioInstance) {
  ioInstance.on("connection", async (socket) => {
    console.log(`🔌 New connection attempt (root) - Socket ID: ${socket.id}`);

    // --- Token extraction ---
    let token = socket.handshake.auth?.token;
    if (!token) {
      const authHeader = socket.handshake.headers?.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    if (!token) {
      console.log("❌ No token provided");
      socket.emit("error", { message: "No token provided" });
      socket.disconnect();
      return;
    }

    // --- Token verification ---
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;

      console.log(`🔍 Processing user ${socket.userId}...`);

      // Disconnect old sockets for this user
      const existingSockets = await ioInstance
        .in(`user:${socket.userId}`)
        .fetchSockets();
      existingSockets.forEach((s) => {
        if (s.id !== socket.id) {
          console.log(
            `🔄 Disconnecting old socket ${s.id} for user ${socket.userId}`
          );
          s.disconnect(true);
        }
      });

      // Join personal room
      socket.join(`user:${socket.userId}`);
      console.log(
        `👤 User ${socket.userId} joined room: user:${socket.userId}`
      );

      // Update DB
      await User.update(
        { socket_id: socket.id },
        { where: { id: socket.userId } }
      );
      console.log(`💾 Updated socket_id in database for user ${socket.userId}`);

      // Check if user is a delivery agent
      const agent = await DeliveryAgent.findOne({
        where: { user_id: socket.userId, status: "active" },
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "profileimage"],
          },
        ],
      });

      if (agent) {
        // This is an agent - set up agent-specific functionality
        socket.agentId = agent.id;
        socket.isAgent = true;
        console.log(
          `✅ Agent connected: DeliveryAgent ${socket.agentId}, User ${socket.userId}, Socket ${socket.id}`
        );

        // Join agent rooms
        socket.join(`agent:${socket.agentId}`);
        socket.join("agents");
        console.log(
          `🏠 Agent joined rooms: agent:${socket.agentId}, user:${socket.userId}, agents`
        );

        // Set agent as online
        // await User.update(
        //   { is_agent_online: "1" },
        //   { where: { id: socket.userId } }
        // );
        console.log(`✅ Agent ${socket.userId} set as online`);

        // Add debugTest handler (for testing)
        socket.on("debugTest", (data, ack) => {
          console.log(
            `🐛 DEBUG TEST: Received from agent ${socket.agentId}:`,
            data
          );
          console.log(
            `🐛 Agent Socket ID: ${socket.id}, User ID: ${socket.userId}`
          );
          ack?.({ ok: true, message: "Debug test received successfully" });
        });

        // Add sendLocation handler for agents
        socket.on("sendLocation", async (payload, ack) => {
          const {
            lat,
            lng,
            is_on_delivery,
            delivery_sender_id,
            location_type,
          } = payload || {};
          
          console.log(
            `📍 Location from agent: ${JSON.stringify(payload)} | agentId: ${
              socket.agentId
            } | socket: ${socket.id}`
          );

          const adminNamespace = ioInstance.of("/admin");

          // Ensure trackingMap exists globally
          if (typeof global.trackingMap === "undefined") {
            console.log("❌ trackingMap not found - initializing...");
            global.trackingMap = new Map();
          }

          // Emit to all admins tracking this agent (admin panel live tracking)
          const adminSockets = global.trackingMap.get(socket.agentId);
          if (adminSockets && adminSockets.size > 0) {
            adminSockets.forEach((adminSocketId) => {
              adminNamespace.to(adminSocketId).emit("agent:location", {
                agentId: socket.agentId,
                lat,
                lng,
                is_on_delivery,
                delivery_sender_id,
                location_type,
                timestamp: new Date().toISOString(),
              });
            });
            console.log(
              `� Sent live location to admins tracking agent ${socket.agentId}:`,
              Array.from(adminSockets)
            );
          } else {
            console.log(
              `📡 No admins tracking agent ${socket.agentId} for live location update.`
            );
          }

          if (adminSockets?.size) {
            adminSockets.forEach((adminSocketId) => {
              console.log(
                `📤 Sending locationUpdate to admin socket: ${adminSocketId}`
              );
              adminNamespace.to(adminSocketId).emit("locationUpdate", {
                agentId: socket.agentId,
                timestamp: new Date().toISOString(),
                ...payload,
              });
            });
            console.log(
              `📡 locationUpdate emitted to ${adminSockets.size} tracking admins for agent ${socket.agentId}`
            );
          } else {
            console.log(`📡 No admins tracking agent ${socket.agentId}`);
          }

          try {
            // Update agent location in DB
            agent.current_latitude = lat;
            agent.current_longitude = lng;
            await agent.save();
            console.log(
              `💾 Updated agent ${socket.agentId} location: lat=${lat}, lng=${lng}`
            );

            // Handle delivery tracking if on delivery
            if (is_on_delivery == "1" && delivery_sender_id) {
              await DeliverAgentLocationTracking.create({
                delivery_agent_id: socket.agentId,
                delivery_sender_id,
                latitude: lat,
                longitude: lng,
                location_type,
              });

              const deliverySender = await DeliverySender.findOne({
                where: { id: delivery_sender_id },
                include: [
                  { model: User, as: "sender", attributes: ["id", "name"] },
                ],
              });

              if (deliverySender) {
                ioInstance
                  .to(`user:${deliverySender.user_id}`)
                  .emit("delivery:agent_location_update", {
                    delivery_sender_id,
                    agent_user_id: agent.user_id,
                    agent_name: agent.user?.name || null,
                    agent_profileimage: agent.user?.profileimage || null,
                    current_latitude: lat,
                    current_longitude: lng,
                    timestamp: new Date().toISOString(),
                  });

                console.log(
                  `📍 Delivery location update sent to user ${deliverySender.user_id}`
                );
              }
            }

            console.log(
              `✅ Location update successful for agent ${socket.agentId}`
            );
            ack?.({
              ok: true,
              message: "Location sent and saved successfully",
            });
          } catch (error) {
            console.error("❌ Error saving agent location:", error);
            ack?.({ ok: false, error: "internal_error" });
          }
        });

        console.log(`🔧 sendLocation handler attached for agent ${socket.agentId}`);
        
        // Mark that agent handlers are set - prevent attachHandlers from overriding
        socket.agentHandlersAttached = true;
        
      } else {
        console.log(`👤 Regular user connected: ${socket.userId}`);
        socket.isAgent = false;
      }

      // Only attach common handlers if this is NOT an agent or agent handlers weren't set
      if (!socket.agentHandlersAttached) {
        attachHandlers(socket, socket.userId);
        console.log(`🎯 Event handlers attached for user ${socket.userId}`);
      } else {
        console.log(`🚚 Skipping attachHandlers for agent ${socket.agentId} - agent handlers already set`);
      }

      // Send connection success
      socket.emit("connected", {
        message: "Socket connected successfully",
        userId: socket.userId,
        socketId: socket.id,
        isAgent: socket.isAgent || false,
      });

      // Handle disconnect
      socket.on("disconnect", async () => {
        try {
          console.log(
            `🔌 Socket ${socket.id} disconnecting for user ${socket.userId}`
          );

          if (socket.isAgent) {
            // await User.update(
            //   { socket_id: null, is_agent_online: "0" },
            //   { where: { id: socket.userId, socket_id: socket.id } }
            // );
            console.log(`🚚 Agent ${socket.userId} set offline`);
          } else {
            await User.update(
              { socket_id: null },
              { where: { id: socket.userId, socket_id: socket.id } }
            );
            console.log(`👤 User ${socket.userId} socket_id cleared`);
          }
        } catch (err) {
          console.error("disconnect error:", err);
        }
      });
    } catch (err) {
      console.error("❌ Invalid token:", err.message);
      socket.emit("error", { message: "Invalid token" });
      socket.disconnect();
      return;
    }
  });
}

// --- Updated initAdminNamespace function ---
function initAdminNamespace(ioInstance) {
  const adminNamespace = ioInstance.of("/admin");

  adminNamespace.on("connection", async (socket) => {
    console.log(`🔌 Admin connection attempt - Socket ID: ${socket.id}`);

    // --- Token extraction ---
    let token = socket.handshake.auth?.token;
    if (!token) {
      const authHeader = socket.handshake.headers?.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    if (!token) {
      console.log(`❌ No token provided for admin socket ${socket.id}`);
      socket.emit("error", { message: "Authentication token required" });
      socket.disconnect();
      return;
    }

    // --- Token verification ---
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const adminId = decoded.id;

      // Verify admin exists
      const admin = await Admin.findByPk(adminId);
      if (!admin) {
        console.log(
          `❌ Admin not found for socket ${socket.id}, id: ${adminId}`
        );
        socket.emit("error", { message: "Admin not found" });
        socket.disconnect();
        return;
      }

      socket.adminId = adminId;
      console.log(
        `✅ Admin authenticated: Admin ${adminId}, Socket ${socket.id}`
      );

      // Update DB with socket_id
      await Admin.update({ socket_id: socket.id }, { where: { id: adminId } });
      console.log(`💾 Updated socket_id in Admin table for admin ${adminId}`);

      // Join admin room
      socket.join(`admin:${adminId}`);
      console.log(`👤 Admin ${adminId} joined room: admin:${adminId}`);

      // track which agents this admin is watching
      socket.watchedAgents = new Set();

      // Initialize trackingMap globally if not exists
      if (typeof global.trackingMap === "undefined") {
        global.trackingMap = new Map();
        console.log("🗺️ Initialized global trackingMap");
      }

      // --- Admin subscribes directly to agentId ---
      socket.on("watchAgent", async ({ agentId }) => {
        console.log(`👀 Admin ${socket.id} is watching agent ${agentId}`);

        if (!agentId) {
          console.log("❌ No agentId provided in watchAgent");
          return;
        }

        // Add this admin socket to trackingMap
        if (!global.trackingMap.has(agentId)) {
          global.trackingMap.set(agentId, new Set());
          console.log(`📋 Created new tracking set for agent ${agentId}`);
        }
        global.trackingMap.get(agentId).add(socket.id);
        socket.watchedAgents.add(agentId);

        console.log(`📡 Admin ${socket.id} now tracking agent ${agentId}`);
        console.log(
          `📊 Current tracking map:`,
          Array.from(global.trackingMap.entries()).map(([key, value]) => [
            key,
            Array.from(value),
          ])
        );
      });

      socket.on("unwatchAgent", ({ agentId }) => {
        console.log(`👋 Admin ${socket.id} stopped watching agent ${agentId}`);

        if (agentId && socket.watchedAgents.has(agentId)) {
          const set = global.trackingMap.get(agentId);
          if (set) {
            set.delete(socket.id);
            if (!set.size) {
              global.trackingMap.delete(agentId);
              console.log(`🗑️ Removed empty tracking set for agent ${agentId}`);
            }
          }
          socket.watchedAgents.delete(agentId);
          console.log(
            `✅ Admin ${socket.id} stopped tracking agent ${agentId}`
          );
        }
      });

      // Send connection success
      socket.emit("connected", {
        message: "Admin socket connected successfully",
        adminId: adminId,
        socketId: socket.id,
      });

      socket.on("disconnect", async () => {
        console.log(
          `❌ Admin disconnected: ${socket.id}, clearing socket_id for admin ${adminId}`
        );
        try {
          await Admin.update(
            { socket_id: null },
            { where: { id: adminId, socket_id: socket.id } }
          );
          console.log(`🧹 Cleared socket_id for admin ${adminId}`);
        } catch (err) {
          console.error("Error clearing admin socket_id:", err);
        }

        // Clean up tracking map
        socket.watchedAgents.forEach((agentId) => {
          const set = global.trackingMap.get(agentId);
          if (set) {
            set.delete(socket.id);
            if (!set.size) {
              global.trackingMap.delete(agentId);
              console.log(
                `🗑️ Cleaned up tracking for agent ${agentId} on admin disconnect`
              );
            }
          }
        });
        console.log(
          `🧹 Cleaned up tracking map for disconnected admin ${socket.id}`
        );
      });
    } catch (err) {
      console.error(
        `❌ Admin authentication failed for socket ${socket.id}:`,
        err.message
      );
      socket.emit("error", { message: "Invalid token" });
      socket.disconnect();
    }
  });
}

/******************************
 * INIT SOCKET.IO
 ******************************/

const initSocket = (server) => {
  // Check if JWT_SECRET is available
  if (!process.env.JWT_SECRET) {
    console.error(
      "❌ JWT_SECRET environment variable is not set! Socket authentication will fail."
    );
    throw new Error(
      "JWT_SECRET environment variable is required for socket authentication"
    );
  }

  ioInstance = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  // Initialize namespaces
  initAdminNamespace(ioInstance);
  initRootNamespace(ioInstance); // agents now handled at root
  global.trackingMap = new Map();

  console.log("🚀 Socket.io server initialized");

  ioInstance.on("connection", async (socket) => {
    try {
      console.log(`🔌 New socket connection attempt - ID: ${socket.id}`);
      console.log(`📋 Socket handshake data:`, {
        auth: socket.handshake.auth,
        headers: socket.handshake.headers,
        query: socket.handshake.query,
      });

      // Try multiple ways to get the token
      let token = socket.handshake.auth?.token;

      if (!token) {
        // Fallback to authorization header
        const authHeader = socket.handshake.headers?.authorization;
        if (authHeader && authHeader.startsWith("Bearer ")) {
          token = authHeader.replace("Bearer ", "");
          console.log(`🔑 Token found in authorization header`);
        }
      }

      if (!token) {
        // Fallback to query parameter
        token = socket.handshake.query?.token;
        if (token) {
          console.log(`🔑 Token found in query parameter`);
        }
      }

      if (!token) {
        console.log(
          `❌ No token found for socket ${socket.id} - disconnecting`
        );
        socket.emit("error", { message: "Authentication token required" });
        socket.disconnect();
        return;
      }

      console.log(
        `🔑 Token found for socket ${socket.id}, attempting verification...`
      );

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded || !decoded.id) {
          console.log(
            `❌ Invalid token structure for socket ${socket.id} - disconnecting`
          );
          socket.emit("error", { message: "Invalid token structure" });
          socket.disconnect();
          return;
        }

        const userId = decoded.id;
        console.log(
          `✅ Token verified successfully for user ${userId} on socket ${socket.id}`
        );

        socket.user = { id: userId };

        // disconnect old sockets for this user
        const existingSockets = await ioInstance
          .in(`user:${userId}`)
          .fetchSockets();
        existingSockets.forEach((s) => {
          if (s.id !== socket.id) {
            console.log(
              `🔄 Disconnecting old socket ${s.id} for user ${userId}`
            );
            s.disconnect(true);
          }
        });

        // join personal room
        socket.join(`user:${userId}`);
        console.log(`👤 User ${userId} joined room: user:${userId}`);

        // update DB
        await User.update({ socket_id: socket.id }, { where: { id: userId } });
        console.log(`💾 Updated socket_id in database for user ${userId}`);

        // Check if user is a delivery agent and join agents room if needed
        const dbUser = await User.findByPk(userId);
        if (dbUser && dbUser.wants_to_deliver_package === "1") {
          const deliveryAgent = await DeliveryAgent.findOne({
            where: { user_id: userId, status: "active" },
          });

          if (deliveryAgent) {
            socket.join("agents");
            console.log(`🚚 Agent ${userId} joined agents room`);

            // Set agent as online
            // await User.update(
            //   { is_agent_online: "1" },
            //   { where: { id: userId } }
            // );
            console.log(`✅ Agent ${userId} set as online`);
          }
        }

        // attach event handlers
        attachHandlers(socket, userId);
        console.log(`🎯 Event handlers attached for user ${userId}`);

        // Send connection success event
        socket.emit("connected", {
          message: "Socket connected successfully",
          userId: userId,
          socketId: socket.id,
        });

        // cleanup
        socket.on("disconnect", async () => {
          try {
            console.log(
              `🔌 Socket ${socket.id} disconnecting for user ${userId}`
            );
            socket.removeAllListeners(); // 👈 prevents duplicate handlers

            const deliveryAgent = await DeliveryAgent.findOne({
              where: {
                user_id: userId,
                status: { [Op.in]: ["active", "pending"] },
              },
            });

            if (deliveryAgent) {
              // await User.update(
              //   { socket_id: null, is_agent_online: "0" },
              //   { where: { id: userId, socket_id: socket.id } }
              // );
              console.log(`🚚 Agent ${userId} set offline`);

              // Emit disconnect notification to the agent themselves
              socket.emit("agent:disconnected", {
                message: "You have been disconnected from the server",
                timestamp: new Date().toISOString(),
                userId: userId,
              });

              // Emit to other users that this agent is now offline (if needed)
              // This could be useful for admin panels or other monitoring systems
              ioInstance.emit("agent:went_offline", {
                agent_user_id: userId,
                timestamp: new Date().toISOString(),
              });
            } else {
              await User.update(
                { socket_id: null },
                { where: { id: userId, socket_id: socket.id } }
              );
              console.log(`👤 User ${userId} socket_id cleared`);

              // Emit disconnect notification to the user themselves
              socket.emit("user:disconnected", {
                message: "You have been disconnected from the server",
                timestamp: new Date().toISOString(),
                userId: userId,
              });
            }

            console.log(`🔌 Socket ${socket.id} cleaned up for user ${userId}`);
          } catch (err) {
            console.error("disconnect error:", err);
          }
        });

        console.log(
          `🎉 Socket ${socket.id} successfully connected for user ${userId}`
        );
      } catch (jwtError) {
        console.error(
          `❌ JWT verification failed for socket ${socket.id}:`,
          jwtError.message
        );
        socket.emit("error", { message: "Invalid or expired token" });
        socket.disconnect();
        return;
      }
    } catch (err) {
      console.error(`❌ Connection error for socket ${socket.id}:`, err);
      socket.emit("error", { message: "Connection failed" });
      socket.disconnect();
    }
  });

  return ioInstance;
};

function getIo() {
  return ioInstance;
}

async function getOnlineAgents() {
  try {
    const onlineAgents = await User.findAll({
      where: {
        is_agent_online: "1",
        is_on_delivery: "0",
        wants_to_deliver_package: "1",
      },
      attributes: ["id"],
      include: [
        {
          model: DeliveryAgent,
          as: "deliveryAgent",
          where: { status: "active" },
          required: true,
          attributes: [],
        },
      ],
    });

    return onlineAgents.map((agent) => agent.id);
  } catch (error) {
    console.error("Error getting online agents:", error);
    return [];
  }
}

async function isAgentOnline(userId) {
  try {
    const user = await User.findOne({
      where: {
        id: userId,
        is_agent_online: "1",
        wants_to_deliver_package: "1",
      },
      include: [
        {
          model: DeliveryAgent,
          where: {
            status: { [require("sequelize").Op.in]: ["active", "pending"] },
          },
          required: true,
          attributes: [],
        },
      ],
    });
    return !!user;
  } catch (error) {
    console.error("Error checking if agent is online:", error);
    return false;
  }
}

async function getOnlineAgentsCount() {
  try {
    const count = await User.count({
      where: {
        is_agent_online: "1",
        wants_to_deliver_package: "1",
      },
      include: [
        {
          model: DeliveryAgent,
          where: {
            status: { [require("sequelize").Op.in]: ["active", "pending"] },
          },
          required: true,
          attributes: [],
        },
      ],
    });
    return count;
  } catch (error) {
    console.error("Error getting online agents count:", error);
    return 0;
  }
}

module.exports = { initSocket, getIo, getOnlineAgents, isAgentOnline, getOnlineAgentsCount };

