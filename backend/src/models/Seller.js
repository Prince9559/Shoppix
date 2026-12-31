
const mongoose = require("mongoose");

const sellerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    storeName: {
      type: String,
      required: [true, "Store name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    storeDescription: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ""
    },
    businessEmail: {
      type: String,
      required: [true, "Business email is required"],
      lowercase: true,
      trim: true
    },
    businessPhone: {
      type: String,
      required: [true, "Business phone is required"],
      trim: true
    },
    businessAddress: {
      type: String,
      required: [true, "Business address is required"],
      trim: true
    },
    taxId: {
      type: String,
      trim: true,
      default: ""
    },
    bankAccountName: {
      type: String,
      trim: true,
      default: ""
    },
    bankAccountNumber: {
      type: String,
      select: false,
      default: ""
    },
    ifscCode: {
      type: String,
      trim: true,
      default: ""
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending"
    },
    rejectionReason: {
      type: String,
      default: ""
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

const Seller = mongoose.model("Seller", sellerSchema);

module.exports = Seller;
