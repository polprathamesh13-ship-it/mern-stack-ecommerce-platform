const AppError = require("../utils/AppError");

// Usage: router.post("/x", validate(someSchema), controller)
const validate = (schema, source = "body") => (req, res, next) => {
  const input = source === "body" ? req.body : req[source];
  const result = schema.safeParse(input);

  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    return next(new AppError(message, 400));
  }

  if (source === "body") {
    req.body = result.data;
  } else {
    req.validated = req.validated || {};
    req.validated[source] = result.data;
  }
  next();
};

module.exports = validate;

// यह कोड एक validate middleware है, जो request का data route तक पहुँचने से पहले जाँचता है।
//  यह zod जैसी schema library के साथ काम करता है।

// यह कोड किसलिए है?

// Client कुछ भी भेज सकता है। अगर कोई email की जगह खाली string या price की जगह text भेज दे,
//  तो database या controller में गड़बड़ी हो सकती है। यह middleware controller तक जाने से पहले data की जाँच करता है,
//  और गलत data को वहीं रोक देता है।