
require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");
const { connectCloudinary } = require("./config/cloudinary");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    connectCloudinary();

    app.listen(PORT, () => {
      console.log(`Shoppix server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
