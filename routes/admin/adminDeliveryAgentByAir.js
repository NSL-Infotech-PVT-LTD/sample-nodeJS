const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/deliveryAgentByAir');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");
const { requiredFieldValidator, validate } = require('../../config/services/validations');

const multer = require("multer");
// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

//*********************************** All Delivery Agents List *********************/
router.get("/list", authAdminMiddleware, Controller.getAllDeliveryAgentsByAir);

//*************************** View Delivery Agent Details ***************************/
router.get("/view/:id", authAdminMiddleware, Controller.getDeliveryAgentByAirDetails);

//*************************** Delete Delivery Agent ***************************/
router.delete("/delete/:id", authAdminMiddleware, Controller.deleteDeliveryAgentByAir);


//*************************** Approved or Reject Delivery Agent ***************************/
router.post("/change-status", authAdminMiddleware, Controller.agentByAirStatusChange);

//*************************** Get delivery history ***************************/
router.get("/history/:id",  authAdminMiddleware, Controller.getAgentAirDeliveryHistory);

/*************************** agent details by user  ***************************/
router.get("/agent-details/:id", authAdminMiddleware, Controller.getAgentByAirDetails);

module.exports = router;