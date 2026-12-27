const router = require("express").Router();
const controller = require("../controllers/category.controller");
const { authenticate, authorize } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.get("/", controller.list);
router.post("/", authenticate, authorize("admin"), validate(schemas.categoryCreate), controller.create);
router.patch("/:id", authenticate, authorize("admin"), validate(schemas.idParams, "params"), validate(schemas.categoryUpdate), controller.update);
router.delete("/:id", authenticate, authorize("admin"), validate(schemas.idParams, "params"), controller.remove);

module.exports = router;
