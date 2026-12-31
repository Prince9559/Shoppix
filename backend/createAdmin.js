
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const createAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = "kumarprince95596186@gmail.com";
    const password = "Prince@123";

    const existingUser = await mongoose.connection
      .collection("users")
      .findOne({ email });

    if (existingUser) {
      console.log("This email is already registered.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await mongoose.connection.collection("users").insertOne({
      name: "Shoppix Admin",
      email,
      password: hashedPassword,
      phone: "",
      role: "admin",
      avatar: "",
      isActive: true,
      isEmailVerified: false,
      lastLogin: null,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    console.log("Admin account created successfully!");
  } catch (error) {
    console.error("Admin creation failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

createAdmin();
