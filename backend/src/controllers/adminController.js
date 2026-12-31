
const Seller = require("../models/Seller");

// Get all seller applications
const getAllSellerApplications = async (req, res, next) => {
  try {
    const sellers = await Seller.find()
      .populate("user", "name email phone")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Seller applications fetched successfully.",
      count: sellers.length,
      sellers
    });
  } catch (error) {
    next(error);
  }
};

// Get pending seller applications
const getPendingSellerApplications = async (req, res, next) => {
  try {
    const sellers = await Seller.find({
      status: "pending"
    })
      .populate("user", "name email phone")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Pending seller applications fetched successfully.",
      count: sellers.length,
      sellers
    });
  } catch (error) {
    next(error);
  }
};

// Approve seller application
const approveSellerApplication = async (req, res, next) => {
  try {
    const seller = await Seller.findById(req.params.id);

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller application not found."
      });
    }

    if (seller.status === "approved") {
      return res.status(400).json({
        success: false,
        message: "Seller application is already approved."
      });
    }

    if (seller.status === "suspended") {
      return res.status(400).json({
        success: false,
        message: "Suspended seller cannot be approved directly."
      });
    }

    seller.status = "approved";
    seller.rejectionReason = "";

    await seller.save();

    await require("../models/User").findByIdAndUpdate(
      seller.user,
      { role: "seller" }
    );

    res.status(200).json({
      success: true,
      message: "Seller application approved successfully.",
      seller: {
        id: seller._id,
        storeName: seller.storeName,
        status: seller.status
      }
    });
  } catch (error) {
    next(error);
  }
};

// Reject seller application
const rejectSellerApplication = async (req, res, next) => {
  try {
    const { rejectionReason } = req.body;

    if (
      typeof rejectionReason !== "string" ||
      !rejectionReason.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required."
      });
    }

    const seller = await Seller.findById(req.params.id);

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller application not found."
      });
    }

    if (seller.status === "approved") {
      return res.status(400).json({
        success: false,
        message: "Approved seller application cannot be rejected directly."
      });
    }

    if (seller.status === "suspended") {
      return res.status(400).json({
        success: false,
        message: "Suspended seller application cannot be rejected."
      });
    }

    seller.status = "rejected";
    seller.rejectionReason = rejectionReason.trim();

    await seller.save();

    res.status(200).json({
      success: true,
      message: "Seller application rejected successfully.",
      seller: {
        id: seller._id,
        storeName: seller.storeName,
        status: seller.status,
        rejectionReason: seller.rejectionReason
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllSellerApplications,
  getPendingSellerApplications,
  approveSellerApplication,
  rejectSellerApplication
};
