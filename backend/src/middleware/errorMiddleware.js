
const multer = require("multer");

const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  res.status(404);
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || "Internal Server Error";

  if (err instanceof multer.MulterError) 
    {
    statusCode = 400;

    if (err.code === "LIMIT_FILE_SIZE") {
      message = "File size cannot exceed 5 MB.";
    } else if (err.code === "LIMIT_FILE_COUNT") {
      message = "Maximum 10 files can be uploaded at once.";
    } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Unexpected file field. Please check the form-data key.";
    }
  }

  // Unsupported file type
  if (
    err.message ===
    "Only JPG, JPEG, PNG and WEBP images are allowed."
  ) {
    statusCode = 400;
    message = err.message;
  }

  res.status(statusCode).json({
    success: false,
    message
  });
};

module.exports = {
  notFound,
  errorHandler
};
