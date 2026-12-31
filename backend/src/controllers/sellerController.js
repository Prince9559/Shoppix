
const mongoose = require("mongoose");
const Seller = require("../models/Seller");
const Order = require("../models/Order");

// Get approved and active seller
const getActiveSeller = async (userId) => {
  return await Seller.findOne({
    user: userId,
    status: "approved",
    isActive: true
  });
};

// Calculate overall order status from seller item statuses
const calculateOrderStatus = (items) => {
  const statuses = items.map((item) => item.sellerStatus);

  const activeStatuses = statuses.filter(
    (status) => !["cancelled", "returned"].includes(status)
  );

  if (activeStatuses.length === 0) {
    if (statuses.every((status) => status === "cancelled")) {
      return "cancelled";
    }

    if (statuses.some((status) => status === "returned")) {
      return "returned";
    }

    return "cancelled";
  }

  if (activeStatuses.every((status) => status === "delivered")) {
    return "delivered";
  }

  if (
    activeStatuses.every((status) =>
      ["out_for_delivery", "delivered"].includes(status)
    ) &&
    activeStatuses.some((status) => status === "out_for_delivery")
  ) {
    return "out_for_delivery";
  }

  if (
    activeStatuses.every((status) =>
      ["shipped", "out_for_delivery", "delivered"].includes(status)
    )
  ) {
    return "shipped";
  }

  if (
    activeStatuses.some((status) =>
      ["processing", "shipped", "out_for_delivery", "delivered"].includes(status)
    )
  ) {
    return "processing";
  }

  if (
    activeStatuses.every((status) =>
      ["confirmed", "processing", "shipped", "out_for_delivery", "delivered"].includes(status)
    )
  ) {
    return "confirmed";
  }

  return "pending";
};

// Register as a seller
const registerSeller = async (req, res, next) => {
  try {
    const {
      storeName,
      storeDescription,
      businessEmail,
      businessPhone,
      businessAddress,
      taxId
    } = req.body;

    if (
      !storeName ||
      !businessEmail ||
      !businessPhone ||
      !businessAddress
    ) {
      return res.status(400).json({
        success: false,
        message: "Store name, business email, business phone and business address are required."
      });
    }

    const existingSeller = await Seller.findOne({
      user: req.user._id
    });

    if (existingSeller) {
      return res.status(409).json({
        success: false,
        message: "You have already submitted a seller application."
      });
    }

    const seller = await Seller.create({
      user: req.user._id,
      storeName,
      storeDescription,
      businessEmail,
      businessPhone,
      businessAddress,
      taxId
    });

    return res.status(201).json({
      success: true,
      message: "Seller application submitted successfully. Awaiting admin approval.",
      seller: {
        id: seller._id,
        storeName: seller.storeName,
        businessEmail: seller.businessEmail,
        businessPhone: seller.businessPhone,
        businessAddress: seller.businessAddress,
        status: seller.status
      }
    });
  } catch (error) {
    next(error);
  }
};

// Get seller profile
const getMySellerProfile = async (req, res, next) => {
  try {
    const seller = await Seller.findOne({
      user: req.user._id
    });

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller application not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Seller profile fetched successfully.",
      seller: {
        id: seller._id,
        storeName: seller.storeName,
        storeDescription: seller.storeDescription,
        businessEmail: seller.businessEmail,
        businessPhone: seller.businessPhone,
        businessAddress: seller.businessAddress,
        status: seller.status,
        rejectionReason: seller.rejectionReason,
        isActive: seller.isActive
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update seller profile
const updateSellerProfile = async (req, res, next) => {
  try {
    const {
      storeName,
      storeDescription,
      businessEmail,
      businessPhone,
      businessAddress,
      taxId
    } = req.body;

    const seller = await Seller.findOne({
      user: req.user._id
    });

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller application not found."
      });
    }

    if (seller.status === "suspended") {
      return res.status(403).json({
        success: false,
        message: "Suspended sellers cannot update their profile."
      });
    }

    if (storeName !== undefined) {
      if (
        typeof storeName !== "string" ||
        storeName.trim().length < 2 ||
        storeName.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Store name must be between 2 and 100 characters."
        });
      }

      seller.storeName = storeName.trim();
    }

    if (storeDescription !== undefined) {
      if (typeof storeDescription !== "string") {
        return res.status(400).json({
          success: false,
          message: "Store description must be a string."
        });
      }

      seller.storeDescription = storeDescription.trim();
    }

    if (businessEmail !== undefined) {
      if (
        typeof businessEmail !== "string" ||
        !businessEmail.includes("@")
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid business email."
        });
      }

      seller.businessEmail = businessEmail.trim().toLowerCase();
    }

    if (businessPhone !== undefined) {
      if (typeof businessPhone !== "string" || !businessPhone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid business phone."
        });
      }

      seller.businessPhone = businessPhone.trim();
    }

    if (businessAddress !== undefined) {
      if (
        typeof businessAddress !== "string" ||
        !businessAddress.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Business address cannot be empty."
        });
      }

      seller.businessAddress = businessAddress.trim();
    }

    if (taxId !== undefined) {
      if (typeof taxId !== "string") {
        return res.status(400).json({
          success: false,
          message: "Tax ID must be a string."
        });
      }

      seller.taxId = taxId.trim();
    }

    await seller.save();

    return res.status(200).json({
      success: true,
      message: "Seller profile updated successfully.",
      seller: {
        id: seller._id,
        storeName: seller.storeName,
        storeDescription: seller.storeDescription,
        businessEmail: seller.businessEmail,
        businessPhone: seller.businessPhone,
        businessAddress: seller.businessAddress,
        status: seller.status,
        taxId: seller.taxId
      }
    });
  } catch (error) {
    next(error);
  }
};

// Deactivate seller account
const deactivateSellerAccount = async (req, res, next) => {
  try {
    const seller = await Seller.findOne({
      user: req.user._id
    });

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller application not found."
      });
    }

    if (!seller.isActive) {
      return res.status(400).json({
        success: false,
        message: "Seller account is already deactivated."
      });
    }

    seller.isActive = false;
    await seller.save();

    return res.status(200).json({
      success: true,
      message: "Seller account deactivated successfully."
    });
  } catch (error) {
    next(error);
  }
};

// Get seller's orders
const getSellerOrders = async (req, res, next) => {
  try {
    const seller = await getActiveSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Only approved and active sellers can access orders."
      });
    }

    const orders = await Order.find({
      "items.seller": seller._id
    })
      .populate("user", "name email")
      .populate("items.product", "name images")
      .sort({ createdAt: -1 });

    const sellerOrders = orders.map((order) => {
      const sellerItems = order.items.filter(
        (item) => item.seller.toString() === seller._id.toString()
      );

      return {
        _id: order._id,
        orderNumber: order.orderNumber,
        customer: order.user,
        items: sellerItems,
        shippingAddress: order.shippingAddress,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt
      };
    });

    return res.status(200).json({
      success: true,
      count: sellerOrders.length,
      orders: sellerOrders
    });
  } catch (error) {
    next(error);
  }
};

// Get a single seller order
const getSellerOrderById = async (req, res, next) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    const seller = await getActiveSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Only approved and active sellers can access orders."
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      "items.seller": seller._id
    })
      .populate("user", "name email")
      .populate("items.product", "name images");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found in your store."
      });
    }

    const sellerItems = order.items.filter(
      (item) => item.seller.toString() === seller._id.toString()
    );

    return res.status(200).json({
      success: true,
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        customer: order.user,
        items: sellerItems,
        shippingAddress: order.shippingAddress,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// Update seller-specific order item statuses
const updateSellerOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { itemId, sellerStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "A valid order item ID is required."
      });
    }

    const allowedTransitions = {
      pending: ["confirmed"],
      confirmed: ["processing"],
      processing: ["shipped"],
      shipped: ["out_for_delivery"],
      out_for_delivery: ["delivered"]
    };

    if (typeof sellerStatus !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid seller status is required."
      });
    }

    const seller = await getActiveSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Only approved and active sellers can manage orders."
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      "items._id": itemId,
      "items.seller": seller._id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order item not found in your store."
      });
    }

    if (["cancelled", "returned"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "This order cannot be updated."
      });
    }

    const item = order.items.id(itemId);

    if (!item || item.seller.toString() !== seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Order item not found in your store."
      });
    }

    if (
      !allowedTransitions[item.sellerStatus] ||
      !allowedTransitions[item.sellerStatus].includes(sellerStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid seller status transition from ${item.sellerStatus} to ${sellerStatus}.`
      });
    }

    if (sellerStatus === "shipped" && !item.sellerTrackingNumber) {
      return res.status(400).json({
        success: false,
        message: "Add shipping details before marking the item as shipped."
      });
    }

    item.sellerStatus = sellerStatus;

    if (sellerStatus === "shipped") {
      item.sellerShippedAt = new Date();
    }

    if (sellerStatus === "delivered") {
      item.sellerDeliveredAt = new Date();
    }

    // Recalculate overall order status using every seller's items
    order.orderStatus = calculateOrderStatus(order.items);

    if (order.orderStatus === "delivered") {
      order.deliveredAt = new Date();
    } else {
      order.deliveredAt = null;
    }

    await order.save();

    return res.status(200).json({
      success: true,
      message: "Seller order item status updated successfully.",
      orderId: order._id,
      item: {
        id: item._id,
        name: item.name,
        sellerStatus: item.sellerStatus,
        sellerShippedAt: item.sellerShippedAt,
        sellerDeliveredAt: item.sellerDeliveredAt
      },
      orderStatus: order.orderStatus
    });
  } catch (error) {
    next(error);
  }
};

// Update seller-specific shipping details
const updateSellerOrderShipping = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { itemId, trackingNumber, courierName } = req.body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "A valid order item ID is required."
      });
    }

    if (
      typeof trackingNumber !== "string" ||
      !trackingNumber.trim() ||
      typeof courierName !== "string" ||
      !courierName.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Tracking number and courier name are required."
      });
    }

    const seller = await getActiveSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Only approved and active sellers can update shipping details."
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      "items._id": itemId,
      "items.seller": seller._id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order item not found in your store."
      });
    }

    if (["cancelled", "returned"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Shipping details cannot be updated for this order."
      });
    }

    const item = order.items.id(itemId);

    if (!item || item.seller.toString() !== seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Order item not found in your store."
      });
    }

    if (!["confirmed", "processing"].includes(item.sellerStatus)) {
      return res.status(400).json({
        success: false,
        message: "Shipping details can only be added to confirmed or processing items."
      });
    }

    item.sellerTrackingNumber = trackingNumber.trim();
    item.sellerCourierName = courierName.trim();

    await order.save();

    return res.status(200).json({
      success: true,
      message: "Seller shipping details updated successfully.",
      item: {
        id: item._id,
        sellerTrackingNumber: item.sellerTrackingNumber,
        sellerCourierName: item.sellerCourierName
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerSeller,
  getMySellerProfile,
  updateSellerProfile,
  deactivateSellerAccount,
  getSellerOrders,
  getSellerOrderById,
  updateSellerOrderStatus,
  updateSellerOrderShipping
};
