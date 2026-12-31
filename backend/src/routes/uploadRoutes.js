
const express = require("express");
const router = express.Router();

const {
  uploadSingleImage,
  uploadMultipleImages
} = require("../controllers/uploadController");

const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// All upload routes require login
router.use(protect);

// Upload single image
router.post("/single", upload.single("image"), uploadSingleImage);

// Upload multiple images
router.post("/multiple", upload.array("images", 10), uploadMultipleImages);

module.exports = router;
