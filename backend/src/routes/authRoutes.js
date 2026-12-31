
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser
} = require("../controllers/authController");

const { authLimiter } = require("../middleware/rateLimitMiddleware");

// Register User
router.post("/register", authLimiter, registerUser);

// Login User
router.post("/login", authLimiter, loginUser);

module.exports = router;
