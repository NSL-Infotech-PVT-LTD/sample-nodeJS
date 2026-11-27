const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/deliveryAgent');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*********************************** All Delivery Agents List *********************/
router.get("/list", authAdminMiddleware, Controller.getAllAgents);

//*************************** View Delivery Agent Details ***************************/
router.get("/view/:id", authAdminMiddleware, Controller.getAgentDetails);

//*************************** Delete Delivery Agent ***************************/
router.delete("/delete/:id", authAdminMiddleware, Controller.deleteAgent);

//*************************** Approved or Reject Delivery Agent ***************************/
router.post("/change-status", authAdminMiddleware, Controller.agentStatusChange);

//*************************** Get delivery history ***************************/
router.get("/history/:id",  authAdminMiddleware, Controller.getAgentDeliveryHistory);

///*************************** agent details by user  ***************************/
router.get("/agent-details/:id", authAdminMiddleware, Controller.getAgentDetailsByUser);


module.exports = router;