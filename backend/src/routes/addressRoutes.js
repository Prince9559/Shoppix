
const express = require("express");
const router = express.Router();

const {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress
} = require("../controllers/addressController");

const { protect } = require("../middleware/authMiddleware");

// All address routes require login
router.use(protect);

// Get all addresses
router.get("/", getAddresses);

// Add new address
router.post("/", addAddress);

// Update address
router.put("/:addressId", updateAddress);

// Set default address
router.patch("/:addressId/default", setDefaultAddress);

// Delete address
router.delete("/:addressId", deleteAddress);

module.exports = router;
