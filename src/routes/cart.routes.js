const router = require("express").Router();
const controller = require("../controllers/cart.controller");
const { authenticate } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const schemas = require("../validators/commerce.validator");

router.use(authenticate);
router.get("/", controller.get);
router.post("/items", validate(schemas.cartAdd), controller.add);
router.patch("/items/:itemId", validate(schemas.itemParams, "params"), validate(schemas.cartUpdate), controller.update);
router.delete("/items/:itemId", validate(schemas.itemParams, "params"), controller.remove);
router.delete("/", controller.clear);

module.exports = router;
