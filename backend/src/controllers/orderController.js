
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Address = require("../models/Address");
const Product = require("../models/Product");
const razorpay = require("../config/razorpay");

// Generate order number
const generateOrderNumber = () => {
  return `SHP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
};

// @desc Place a new order
// @route POST /api/orders
// @access Private
const placeOrder = async (req, res, next) => {
  try {
    const { addressId, paymentMethod, notes } = req.body;

    if (!addressId || !mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(400).json({
        success: false,
        message: "A valid delivery address is required."
      });
    }

    if (!["cod", "razorpay"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method."
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Delivery address not found."
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty."
      });
    }

    const orderItems = [];
    let subtotal = 0;

    for (const cartItem of cart.items) {
      const product = await Product.findOne({
        _id: cartItem.product,
        isActive: true,
        status: "published"
      });

      if (!product) {
        return res.status(400).json({
          success: false,
          message: "One or more products in your cart are unavailable."
        });
      }

      if (product.stock < cartItem.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}.`
        });
      }

      const price =
        product.discountPrice != null
          ? product.discountPrice
          : product.price;

      const itemSubtotal = price * cartItem.quantity;

      orderItems.push({
        product: product._id,
        seller: product.seller,
        name: product.name,
        image:
          product.images && product.images.length > 0
            ? product.images[0].url
            : "",
        price,
        quantity: cartItem.quantity,
        subtotal: itemSubtotal,
        sellerStatus: "pending"
      });

      subtotal += itemSubtotal;
    }

    const shippingCharge = 0;
    const tax = 0;
    const discount = 0;
    const totalAmount = subtotal + shippingCharge + tax - discount;

    const shippingAddress = {
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country
    };

    // Create Razorpay order if online payment is selected
    let razorpayOrder = null;
    const orderNumber = generateOrderNumber();

    if (paymentMethod === "razorpay") {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(totalAmount * 100),
        currency: "INR",
        receipt: orderNumber
      });
    }

    // Create MongoDB order
    const order = await Order.create({
      orderNumber,
      user: req.user._id,
      items: orderItems,
      shippingAddress,
      subtotal,
      shippingCharge,
      tax,
      discount,
      totalAmount,
      paymentMethod,
      paymentStatus: "pending",

      razorpayOrderId: razorpayOrder
        ? razorpayOrder.id
        : "",

      orderStatus: paymentMethod === "cod" ? "confirmed" : "pending",
      notes: notes || ""
    });

    // Update product stock
    const updatedProducts = [];

    for (const item of orderItems) {
      const stockUpdate = await Product.updateOne(
        {
          _id: item.product,
          isActive: true,
          status: "published",
          stock: { $gte: item.quantity }
        },
        {
          $inc: { stock: -item.quantity }
        }
      );

      if (stockUpdate.modifiedCount !== 1) {
        for (const updatedItem of updatedProducts) {
          await Product.updateOne(
            { _id: updatedItem.product },
            { $inc: { stock: updatedItem.quantity } }
          );
        }

        await Order.findByIdAndDelete(order._id);

        return res.status(400).json({
          success: false,
          message: "Product stock changed. Please refresh your cart and try again."
        });
      }

      updatedProducts.push(item);
    }

    // Clear cart after order creation
    cart.items = [];
    await cart.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("user", "name email")
      .populate("items.product", "name images")
      .populate("items.seller", "storeName");

    return res.status(201).json({
      success: true,
      message: "Order created successfully.",

      order: populatedOrder,

      // Frontend Razorpay Checkout details
      razorpay: razorpayOrder
        ? {
            keyId: process.env.RAZORPAY_KEY_ID,
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency
          }
        : null
    });

  } catch (error) {
    next(error);
  }
};

// @desc Verify Razorpay payment
// @route POST /api/orders/verify-payment
// @access Private
const verifyRazorpayPayment = async (req, res, next) => {
  try {
    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (
      !orderId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment verification details are required."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found."
      });
    }

    if (order.paymentMethod !== "razorpay") {
      return res.status(400).json({
        success: false,
        message: "This order does not use Razorpay."
      });
    }

    if (order.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Razorpay order ID does not match."
      });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order has been cancelled."
      });
    }

    // Verify Razorpay signature
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const generatedBuffer = Buffer.from(generatedSignature);
    const receivedBuffer = Buffer.from(razorpay_signature);

    const isAuthentic =
      generatedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(generatedBuffer, receivedBuffer);

    if (!isAuthentic) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature."
      });
    }

    // Update order only once
    if (order.paymentStatus !== "paid") {
      order.paymentStatus = "paid";
      order.orderStatus = "confirmed";
      order.razorpayPaymentId = razorpay_payment_id;
      order.razorpaySignature = razorpay_signature;

      for (const item of order.items) {
        if (item.sellerStatus === "pending") {
          item.sellerStatus = "confirmed";
        }
      }

      await order.save();
    }

    const populatedOrder = await Order.findById(order._id)
      .populate("user", "name email")
      .populate("items.product", "name images")
      .populate("items.seller", "storeName");

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      order: populatedOrder
    });

  } catch (error) {
    next(error);
  }
};

// @desc Get logged-in user's orders
// @route GET /api/orders/my-orders
// @access Private
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      user: req.user._id
    })
      .populate("items.product", "name images")
      .populate("items.seller", "storeName")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get single order
// @route GET /api/orders/:orderId
// @access Private
const getOrderById = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id
    })
      .populate("user", "name email")
      .populate("items.product", "name images")
      .populate("items.seller", "storeName");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found."
      });
    }

    return res.status(200).json({
      success: true,
      order
    });
  } catch (error) {
    next(error);
  }
};

// @desc Cancel an order
// @route PATCH /api/orders/:orderId/cancel
// @access Private
const cancelOrder = async (req, res, next) => {
  let session;

  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    session = await mongoose.startSession();

    let cancellationResult = null;
    let cancellationError = null;

    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        user: req.user._id
      }).session(session);

      if (!order) {
        cancellationError = {
          status: 404,
          message: "Order not found."
        };
        return;
      }

      if (!["pending", "confirmed"].includes(order.orderStatus)) {
        cancellationError = {
          status: 400,
          message: "This order cannot be cancelled at its current status."
        };
        return;
      }

      // Restore stock inside the same transaction
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity } },
          { session }
        );
      }

      // Mark every item as cancelled
      for (const item of order.items) {
        item.sellerStatus = "cancelled";
      }

      order.orderStatus = "cancelled";
      order.cancelledAt = new Date();

      await order.save({ session });

      cancellationResult = order;
    });

    if (cancellationError) {
      return res.status(cancellationError.status).json({
        success: false,
        message: cancellationError.message
      });
    }

    const populatedOrder = await Order.findById(
      cancellationResult._id
    )
      .populate("items.product", "name images")
      .populate("items.seller", "storeName");

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      order: populatedOrder
    });

  } catch (error) {
    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

module.exports = {
  placeOrder,
  verifyRazorpayPayment,
  getMyOrders,
  getOrderById,
  cancelOrder
};
