
const express = require("express");
const router = express.Router();

const {
  registerSeller,
  getMySellerProfile,
  updateSellerProfile,
  deactivateSellerAccount,
  getSellerOrders,
  getSellerOrderById,
  updateSellerOrderStatus,
  updateSellerOrderShipping
} = require("../controllers/sellerController");

const { protect } = require("../middleware/authMiddleware");

// Seller registration and profile
router.post("/register", protect, registerSeller);
router.get("/profile", protect, getMySellerProfile);
router.put("/profile", protect, updateSellerProfile);
router.put("/deactivate", protect, deactivateSellerAccount);

// Seller order management
router.get("/orders", protect, getSellerOrders);
router.get("/orders/:orderId", protect, getSellerOrderById);
router.patch("/orders/:orderId/status", protect, updateSellerOrderStatus);
router.patch("/orders/:orderId/shipping", protect, updateSellerOrderShipping);

module.exports = router;
