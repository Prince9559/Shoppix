
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const resetAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = "kumarprince95596186@gmail.com";
    const password = "Prince@123";

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await mongoose.connection
      .collection("users")
      .updateOne(
        { email },
        {
          $set: {
            password: hashedPassword,
            role: "admin",
            isActive: true
          }
        }
      );

    if (result.matchedCount === 0) {
      console.log("Admin account not found. Create the account first.");
    } else {
      console.log("Admin account updated successfully.");
    }
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

resetAdmin();
