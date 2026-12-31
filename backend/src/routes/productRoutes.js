
const express = require("express");
const router = express.Router();

const {
  createProduct,
  getAllProducts,
  getProductById,
  getMyProducts,
  updateProduct,
  deleteProduct
} = require("../controllers/productController");

const { protect } = require("../middleware/authMiddleware");

// Public routes
router.get("/", getAllProducts);

// Seller routes
router.get("/my-products", protect, getMyProducts);
router.post("/", protect, createProduct);
router.put("/:id", protect, updateProduct);
router.delete("/:id", protect, deleteProduct);

// Keep dynamic ID route after specific routes
router.get("/:id", getProductById);

module.exports = router;
