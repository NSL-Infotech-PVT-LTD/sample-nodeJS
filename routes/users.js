const router = require(`express`).Router();
const userAuth = require(`./user/userAuth`);
const userBankAccounts = require(`./user/userBankAccounts`);
const userWithdrawTransactions = require(`./user/userWithdrawTransactions`);
const userCars = require(`./user/userCars`);
const userCarBookings = require(`./user/userCarBookings`);
const userDeliveryAgent = require(`./user/userDeliveryAgent`);
const userDeliveryAgentByAir = require(`./user/userDeliveryAgentByAir`);
const userDeliverySender = require(`./user/userDeliverySender`);
const userDeliverySenderByAir = require(`./user/userDeliverySenderByAir`);
const userReviewRating = require(`./user/userReviewRating`);
const stripeRoutes = require(`./user/stripeRoutes`);
const stripeTransferRoutes = require(`./user/stripeTransferRoutes`);
const pushNotificationRoutes = require(`./user/pushNotificationRoutes`);
const userConfiguration = require(`./user/userConfiguration`);

const adminAuth = require(`./admin/adminAuth`);
const adminUser = require(`./admin/adminUser`);
const adminDashboard = require(`./admin/adminDashboard`);
const adminCarTypes = require(`./admin/adminCarTypes`);
const adminCar = require(`./admin/adminCar`);
const adminCommissionPercentage = require(`./admin/adminCommissionPercentage`);
const adminCarBooking = require(`./admin/adminCarBooking`);
const adminDeliveryAgents = require(`./admin/adminDeliveryAgents`);
const adminDeliverySender = require(`./admin/adminDeliverySender`);
const adminDeliveryAgentsByAir = require(`./admin/adminDeliveryAgentByAir`);
const adminDeliverySenderByAir = require(`./admin/adminDeliverySenderByAir`);
const adminDeliveryPackagreBasePrice = require(`./admin/adminDeliveryPackageBasePrice`);
const adminConfiguration = require(`./admin/adminConfiguration`);
const adminTransactions = require(`./admin/adminTransactions`)
const adminWithdrawTransactions = require(`./admin/adminWithdrawTransactions`);


const adminHelpAndSupport = require(`./admin/adminHelpAndSupport`);
const adminDeletedAccounts = require(`./admin/adminDeletedAccounts`);

const authMiddleware = require(`../middleware/authMiddleware`);
const { getIo } = require(`../config/services/socket`);

router.use(`/`, userAuth);
router.use(`/user/cars`, userCars);
router.use(`/user/car-booking`, userCarBookings);
router.use(`/user/delivery-agent`, userDeliveryAgent);
router.use(`/user/delivery-agent-by-air`, userDeliveryAgentByAir);
router.use(`/user/delivery-sender`, userDeliverySender);
router.use(`/user/delivery-sender-by-air`, userDeliverySenderByAir);
router.use(`/user/configuration`, userConfiguration);
router.use(`/user/bank-account`, userBankAccounts);
router.use(`/user/withdraw-transactions`, userWithdrawTransactions);

router.use(`/user/review-rating`, userReviewRating);
router.use(`/user/stripe`, stripeRoutes);
router.use(`/user/transfers`, stripeTransferRoutes);
router.use(`/user/push-notification`, pushNotificationRoutes);

router.use(`/admin`, adminAuth);
router.use(`/admin/user`, adminUser);
router.use(`/admin/dashboard`, adminDashboard);
router.use(`/admin/car-type`, adminCarTypes);
router.use(`/admin/cars`, adminCar);
router.use(`/admin/car-booking`, adminCarBooking);
router.use(`/admin/commission-percentage`, adminCommissionPercentage);
router.use(`/admin/delivery-agent`, adminDeliveryAgents);
router.use(`/admin/delivery-sender`, adminDeliverySender);
router.use(`/admin/delivery-package-base-price`, adminDeliveryPackagreBasePrice);
router.use(`/admin/configuration`, adminConfiguration);
router.use(`/admin/delivery-agent-by-air`, adminDeliveryAgentsByAir);
router.use(`/admin/delivery-sender-by-air`, adminDeliverySenderByAir);
router.use(`/admin/transactions`, adminTransactions);
router.use(`/admin/withdraw-transactions`, adminWithdrawTransactions);


router.use(`/admin/help-and-support`, adminHelpAndSupport);
router.use(`/admin/deleted-accounts`, adminDeletedAccounts);

module.exports = router;

