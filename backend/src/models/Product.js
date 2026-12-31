
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: true
    },

    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: 2,
      maxlength: 200
    },

    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      maxlength: 5000
    },

    shortDescription: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ""
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },

    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null
    },

    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: 0
    },

    discountPrice: {
      type: Number,
      default: null,
      min: 0
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Stock must be a whole number."
      }
    },

    sku: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true
    },

    images: [
      {
        url: {
          type: String,
          required: true
        },
        publicId: {
          type: String,
          default: ""
        }
      }
    ],

    specifications: [
      {
        key: {
          type: String,
          trim: true
        },
        value: {
          type: String,
          trim: true
        }
      }
    ],

    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    numReviews: {
      type: Number,
      default: 0,
      min: 0
    },

    tags: [
      {
        type: String,
        trim: true,
        lowercase: true
      }
    ],

    isFeatured: {
      type: Boolean,
      default: false
    },

    isActive: {
      type: Boolean,
      default: true
    },

    status: {
      type: String,
      enum: ["draft", "published", "rejected"],
      default: "draft"
    }
  },
  {
    timestamps: true
  }
);

// Each seller can have the same product slug,
// but duplicate slugs within one seller are not allowed.
productSchema.index(
  { seller: 1, slug: 1 },
  { unique: true }
);

// Search and filtering indexes
productSchema.index({
  name: "text",
  description: "text",
  tags: "text"
});

productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ brand: 1, isActive: 1 });
productSchema.index({ seller: 1, createdAt: -1 });
productSchema.index({ price: 1 });
productSchema.index({ status: 1, isActive: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
