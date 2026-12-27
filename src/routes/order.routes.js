const router = require("express").Router();
const controller = require("../controllers/order.controller");
const { authenticate, authorize } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.use(authenticate);
router.post("/checkout", validate(schemas.checkout), controller.checkout);
router.get("/mine", validate(schemas.orderListQuery, "query"), controller.mine);
router.get("/admin", authorize("admin"), validate(schemas.orderListQuery, "query"), controller.adminList);
router.patch("/:id/mark-cod-paid", authorize("admin"), validate(schemas.idParams, "params"), validate(schemas.emptyBody), controller.markCodPaid);
router.patch("/:id/status", authorize("admin"), validate(schemas.idParams, "params"), validate(schemas.orderStatus), controller.updateStatus);
router.post("/:id/cancel", validate(schemas.idParams, "params"), controller.cancel);
router.get("/:id", validate(schemas.idParams, "params"), controller.get);

module.exports = router;
