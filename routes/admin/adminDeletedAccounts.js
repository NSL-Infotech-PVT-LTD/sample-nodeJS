const express = require("express");
const router = express.Router();
const Controller = require('../../controller/admin/deletedAccounts');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

// Deleted accounts
router.get("/list", authAdminMiddleware, Controller.getDeletedAccounts);

// Delete account reasons
router.get("/reasons-list", authAdminMiddleware, Controller.getAllDeleteReasons);
router.post("/delete-reasons", authAdminMiddleware, Controller.addDeleteReason);
router.delete("/delete-reasons/:id", authAdminMiddleware, Controller.deleteReason);
router.post("/delete-reasons/:id/status", authAdminMiddleware, Controller.changeReasonStatus);
router.put("/delete-reasons/:id", authAdminMiddleware, Controller.editDeleteReason);

module.exports = router;