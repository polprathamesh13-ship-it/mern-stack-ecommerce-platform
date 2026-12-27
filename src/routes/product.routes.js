const router = require("express").Router();
const controller = require("../controllers/product.controller");
const { authenticate, authorize } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.get("/", validate(schemas.productQuery, "query"), controller.list);
router.get("/:id", validate(schemas.idParams, "params"), controller.get);
router.post("/", authenticate, authorize("admin"), validate(schemas.productCreate), controller.create);
router.patch("/:id", authenticate, authorize("admin"), validate(schemas.idParams, "params"), validate(schemas.productUpdate), controller.update);
router.delete("/:id", authenticate, authorize("admin"), validate(schemas.idParams, "params"), controller.remove);

module.exports = router;
