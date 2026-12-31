
const express = require("express");
const router = express.Router();

const {
  getAllSellerApplications,
  getPendingSellerApplications,
  approveSellerApplication,
  rejectSellerApplication
} = require("../controllers/adminController");

const { protect } = require("../middleware/authMiddleware");
const { admin } = require("../middleware/adminMiddleware");

// All routes require admin authentication
router.use(protect, admin);

// Get all seller applications
router.get("/sellers", getAllSellerApplications);

// Get pending seller applications
router.get("/sellers/pending", getPendingSellerApplications);

// Approve seller application
router.put("/sellers/:id/approve", approveSellerApplication);

// Reject seller application
router.put("/sellers/:id/reject", rejectSellerApplication);

module.exports = router;
