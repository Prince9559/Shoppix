
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

// Get logged-in user's cart
const getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id })
      .populate({
        path: "items.product",
        select: "name slug price discountPrice stock images status isActive seller"
      });

    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: []
      });

      return res.status(200).json({
        success: true,
        message: "Cart fetched successfully.",
        cart: {
          _id: cart._id,
          items: [],
          totalItems: 0,
          totalAmount: 0
        }
      });
    }

    const validItems = cart.items.filter(
      (item) =>
        item.product &&
        item.product.isActive &&
        item.product.status === "published"
    );

    if (validItems.length !== cart.items.length) {
      cart.items = validItems;
      await cart.save();

      cart = await Cart.findById(cart._id).populate({
        path: "items.product",
        select: "name slug price discountPrice stock images status isActive seller"
      });
    }

    let totalItems = 0;
    let totalAmount = 0;

    const items = cart.items.map((item) => {
      const product = item.product;
      const unitPrice = product.discountPrice ?? product.price;
      const subtotal = unitPrice * item.quantity;

      totalItems += item.quantity;
      totalAmount += subtotal;

      return {
        _id: item._id,
        product,
        quantity: item.quantity,
        unitPrice,
        subtotal
      };
    });

    res.status(200).json({
      success: true,
      message: "Cart fetched successfully.",
      cart: {
        _id: cart._id,
        items,
        totalItems,
        totalAmount
      }
    });
  } catch (error) {
    next(error);
  }
};

// Add product to cart
const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID is required."
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive integer."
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

    if (product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: "Requested quantity is not available in stock."
      });
    }

    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: []
      });
    }

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;

      if (newQuantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: "Requested quantity exceeds available stock."
        });
      }

      existingItem.quantity = newQuantity;
    } else {
      cart.items.push({
        product: productId,
        quantity
      });
    }

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Product added to cart successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

// Update cart item quantity
const updateCartItem = async (req, res, next) => {
  try {
    const { quantity } = req.body;
    const { itemId } = req.params;

    if (!mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item ID."
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive integer."
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found."
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found."
      });
    }

    const product = await Product.findOne({
      _id: item.product,
      isActive: true,
      status: "published"
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product is no longer available."
      });
    }

    if (quantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: "Requested quantity exceeds available stock."
      });
    }

    item.quantity = quantity;

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

// Remove item from cart
const removeCartItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item ID."
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found."
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found."
      });
    }

    item.deleteOne();

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Product removed from cart successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

// Clear entire cart
const clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found."
      });
    }

    cart.items = [];

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully.",
      cart
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart
};
