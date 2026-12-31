
const mongoose = require("mongoose");
const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");

// Get logged-in user's wishlist
const getWishlist = async (req, res, next) => {
  try {
    let wishlist = await Wishlist.findOne({ user: req.user._id })
      .populate({
        path: "products",
        select: "name slug price discountPrice stock images seller status isActive"
      });

    if (!wishlist) {
      wishlist = await Wishlist.create({
        user: req.user._id,
        products: []
      });
    }

    // Remove products that are deleted or unavailable
    const validProducts = wishlist.products.filter(
      (product) =>
        product &&
        product.isActive &&
        product.status === "published"
    );

    if (validProducts.length !== wishlist.products.length) {
      wishlist.products = validProducts.map((product) => product._id);
      await wishlist.save();

      wishlist = await Wishlist.findById(wishlist._id).populate({
        path: "products",
        select: "name slug price discountPrice stock images seller status isActive"
      });
    }

    res.status(200).json({
      success: true,
      message: "Wishlist fetched successfully.",
      wishlist
    });
  } catch (error) {
    next(error);
  }
};

// Add product to wishlist
const addToWishlist = async (req, res, next) => {
  try {
    const { productId } = req.body;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID is required."
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
      status: "published"
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or unavailable."
      });
    }

    let wishlist = await Wishlist.findOne({
      user: req.user._id
    });

    if (!wishlist) {
      wishlist = await Wishlist.create({
        user: req.user._id,
        products: []
      });
    }

    if (
      wishlist.products.some(
        (id) => id.toString() === productId
      )
    ) {
      return res.status(409).json({
        success: false,
        message: "Product is already in your wishlist."
      });
    }

    wishlist.products.push(productId);

    await wishlist.save();

    res.status(200).json({
      success: true,
      message: "Product added to wishlist successfully.",
      wishlist
    });
  } catch (error) {
    next(error);
  }
};

// Remove product from wishlist
const removeFromWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID."
      });
    }

    const wishlist = await Wishlist.findOne({
      user: req.user._id
    });

    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found."
      });
    }

    const productExists = wishlist.products.some(
      (id) => id.toString() === productId
    );

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your wishlist."
      });
    }

    wishlist.products.pull(productId);

    await wishlist.save();

    res.status(200).json({
      success: true,
      message: "Product removed from wishlist successfully.",
      wishlist
    });
  } catch (error) {
    next(error);
  }
};

// Clear entire wishlist
const clearWishlist = async (req, res, next) => {
  try {
    const wishlist = await Wishlist.findOne({
      user: req.user._id
    });

    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found."
      });
    }

    wishlist.products = [];

    await wishlist.save();

    res.status(200).json({
      success: true,
      message: "Wishlist cleared successfully.",
      wishlist
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist
};
