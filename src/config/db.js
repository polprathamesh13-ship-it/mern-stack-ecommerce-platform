const mongoose = require("mongoose");

let connectionPromise;

const connectDB = async () => {
  const uri = process.env.MONGO_URI && process.env.MONGO_URI.trim();
  if (!uri) {
    throw new Error("MONGO_URI is required; configure it in the project-root .env file");
  }

  if (
    !/^mongodb(?:\+srv)?:\/\//i.test(uri)
    || /<[^>]*>|xxxxx|replace_with|your_mongodb_connection_string/i.test(uri)
  ) {
    throw new Error("MONGO_URI is invalid or still contains a placeholder; set a real MongoDB connection string");
  }

  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;
  if (mongoose.connection.readyState === 2) return mongoose.connection.asPromise();

  connectionPromise = mongoose.connect(uri)
    .then(({ connection }) => {
      console.log(`MongoDB connected: ${connection.host}`);
      return connection;
    })
    .catch((error) => {
      console.error("MongoDB connection failed:", error.name);
      throw new Error(
        "MongoDB connection failed; verify the URI, credentials, cluster availability, and network access",
        { cause: error }
      );
    })
    .finally(() => {
      connectionPromise = undefined;
    });

  return connectionPromise;
};

module.exports = connectDB;