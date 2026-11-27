const express = require('express');
const router = express.Router();
const authMiddleware = require('../../middleware/authMiddleware');
const authAdminMiddleware = require('../../middleware/authAdminMiddleware');
const stripeTransferController = require('../../controller/user/stripeTransferController');

// User routes (require authentication)
router.use(authMiddleware);

// Create a transfer
router.post('/create', stripeTransferController.createTransfer);

// Get user's transfer history
router.get('/history', stripeTransferController.getTransferHistory);

// Get user's transfer statistics
router.get('/statistics', stripeTransferController.getTransferStatistics);

// Get specific transfer details
router.get('/details/:transfer_id', stripeTransferController.getTransferDetails);

// Admin routes (require admin authentication)
router.use('/admin', authAdminMiddleware);

// Get all transfers (admin only)
router.get('/admin/all', stripeTransferController.getAllTransfers);

// Update transfer status (admin only)
router.put('/admin/status/:transfer_id', stripeTransferController.updateTransferStatus);

module.exports = router; 