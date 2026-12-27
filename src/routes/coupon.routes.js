const router = require("express").Router();
const controller = require("../controllers/coupon.controller");
const { authenticate, authorize } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.get("/", authenticate, authorize("admin"), controller.list);
router.post("/", authenticate, authorize("admin"), validate(schemas.couponCreate), controller.create);
router.delete("/:code", authenticate, authorize("admin"), validate(schemas.couponParams, "params"), controller.archive);

module.exports = router;
