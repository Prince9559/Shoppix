
const express = require("express");
const router = express.Router();

const {
  placeOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  verifyRazorpayPayment
} = require("../controllers/orderController");

const { protect } = require("../middleware/authMiddleware");

// All order routes require authentication
router.use(protect);

// Place a new order
router.post("/", placeOrder);

// Get logged-in customer's orders
router.get("/my-orders", getMyOrders);

// Cancel an order
router.patch("/:orderId/cancel", cancelOrder);

// Get single order details
router.get("/:orderId", getOrderById);

router.post("/verify-payment", verifyRazorpayPayment);

module.exports = router;
