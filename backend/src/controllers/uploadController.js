
const { uploadImage } = require("../services/cloudinaryService");

// Upload single image
const uploadSingleImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image to upload."
      });
    }

    const result = await uploadImage(
      req.file.buffer,
      "shoppix/products"
    );

    res.status(200).json({
      success: true,
      message: "Image uploaded successfully.",
      image: result
    });
  } catch (error) {
    next(error);
  }
};

// Upload multiple images
const uploadMultipleImages = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one image to upload."
      });
    }

    const uploadedImages = await Promise.all(
      req.files.map((file) =>
        uploadImage(file.buffer, "shoppix/products")
      )
    );

    res.status(200).json({
      success: true,
      message: "Images uploaded successfully.",
      count: uploadedImages.length,
      images: uploadedImages
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadSingleImage,
  uploadMultipleImages
};
