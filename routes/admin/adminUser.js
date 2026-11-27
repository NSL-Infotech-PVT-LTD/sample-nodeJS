const express = require('express');
const router = express.Router();
const Controller = require('../../controller/admin/user');
const authAdminMiddleware = require("../../middleware/authAdminMiddleware");

const { requiredFieldValidator, validate } = require('../../config/services/validations');

//*********************************** User List *********************/
router.get("/list",authAdminMiddleware,Controller.userList);

//*********************************** User Details *********************/
router.get("/:id",authAdminMiddleware,Controller.userDetails);

//*********************************** User Delete *********************/
router.delete("/:id",authAdminMiddleware,Controller.deleteUser);

//*********************************** Update User Status Change *********************/
router.post("/change-status",authAdminMiddleware,Controller.userStatusChange);

module.exports = router;
