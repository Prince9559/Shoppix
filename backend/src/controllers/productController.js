
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Seller = require("../models/Seller");
const Category = require("../models/Category");
const Brand = require("../models/Brand");

// Generate product slug
const generateSlug = (name) => {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
};

// Check valid MongoDB ObjectId
const isValidId = (id) => {
  return mongoose.isValidObjectId(id);
};

// Get approved and active seller
const getApprovedSeller = async (userId) => {
  return await Seller.findOne({
    user: userId,
    status: "approved",
    isActive: true
  });
};

// Validate active category
const validateCategory = async (categoryId) => {
  if (!isValidId(categoryId)) {
    return false;
  }

  return await Category.exists({
    _id: categoryId,
    isActive: true
  });
};

// Validate active brand
const validateBrand = async (brandId) => {
  if (!isValidId(brandId)) {
    return false;
  }

  return await Brand.exists({
    _id: brandId,
    isActive: true
  });
};

// Create product
const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      description,
      shortDescription,
      category,
      brand,
      price,
      discountPrice,
      stock,
      sku,
      images,
      specifications,
      tags
    } = req.body;

    const seller = await getApprovedSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Only approved and active sellers can create products."
      });
    }

    // Required field validation
    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 200 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 5000 ||
      !category ||
      price === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid name, description, category and price are required."
      });
    }

    const slug = generateSlug(name);

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Product name must contain valid English letters or numbers."
      });
    }

    // Price validation
    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Price must be a valid non-negative number."
      });
    }

    // Stock validation
    if (
      stock !== undefined &&
      (!Number.isInteger(stock) || stock < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Stock must be a non-negative integer."
      });
    }

    // Discount validation
    if (
      discountPrice !== undefined &&
      discountPrice !== null &&
      (
        typeof discountPrice !== "number" ||
        !Number.isFinite(discountPrice) ||
        discountPrice < 0 ||
        discountPrice >= price
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount price must be less than original price."
      });
    }

    // Category validation
    const categoryExists = await validateCategory(category);

    if (!categoryExists) {
      return res.status(404).json({
        success: false,
        message: "Active category not found."
      });
    }

    // Brand validation
    if (brand) {
      const brandExists = await validateBrand(brand);

      if (!brandExists) {
        return res.status(404).json({
          success: false,
          message: "Active brand not found."
        });
      }
    }

    // Check duplicate slug within the same seller only
    const existingProduct = await Product.findOne({
      seller: seller._id,
      slug
    });

    if (existingProduct) {
      return res.status(409).json({
        success: false,
        message: "You already have a product with this name in your store."
      });
    }

    const product = await Product.create({
      seller: seller._id,
      name: name.trim(),
      slug,
      description: description.trim(),
      shortDescription,
      category,
      brand: brand || null,
      price,
      discountPrice: discountPrice ?? null,
      stock: stock ?? 0,
      sku,
      images,
      specifications,
      tags,
      status: "published"
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Product slug or SKU already exists."
      });
    }

    next(error);
  }
};

// Get all published products
const getAllProducts = async (req, res, next) => {
  try {
    const {
      search,
      category,
      brand,
      minPrice,
      maxPrice,
      sort,
      page = 1,
      limit = 12
    } = req.query;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    // Pagination validation
    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      !Number.isInteger(limitNumber) ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100."
      });
    }

    const filter = {
      isActive: true,
      status: "published"
    };

    // Search
    if (search !== undefined) {
      if (typeof search !== "string" || !search.trim()) {
        return res.status(400).json({
          success: false,
          message: "Search term must be a non-empty string."
        });
      }

      filter.$text = {
        $search: search.trim()
      };
    }

    // Category filter
    if (category !== undefined) {
      if (!isValidId(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID."
        });
      }

      filter.category = category;
    }

    // Brand filter
    if (brand !== undefined) {
      if (!isValidId(brand)) {
        return res.status(400).json({
          success: false,
          message: "Invalid brand ID."
        });
      }

      filter.brand = brand;
    }

    // Price filter
    if (minPrice !== undefined || maxPrice !== undefined) {
      const min = minPrice !== undefined ? Number(minPrice) : undefined;
      const max = maxPrice !== undefined ? Number(maxPrice) : undefined;

      if (
        (min !== undefined && (!Number.isFinite(min) || min < 0)) ||
        (max !== undefined && (!Number.isFinite(max) || max < 0))
      ) {
        return res.status(400).json({
          success: false,
          message: "Price filters must be valid non-negative numbers."
        });
      }

      if (min !== undefined && max !== undefined && min > max) {
        return res.status(400).json({
          success: false,
          message: "Minimum price cannot be greater than maximum price."
        });
      }

      filter.price = {};

      if (min !== undefined) {
        filter.price.$gte = min;
      }

      if (max !== undefined) {
        filter.price.$lte = max;
      }
    }

    // Sorting options
    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      priceLowToHigh: { price: 1 },
      priceHighToLow: { price: -1 },
      rating: { averageRating: -1 }
    };

    if (sort && !sortOptions[sort]) {
      return res.status(400).json({
        success: false,
        message: "Invalid sort option."
      });
    }

    const sortBy = sortOptions[sort] || { createdAt: -1 };

    const totalProducts = await Product.countDocuments(filter);

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("brand", "name slug")
      .populate("seller", "storeName")
      .sort(sortBy)
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);

    res.status(200).json({
      success: true,
      message: "Products fetched successfully.",
      count: products.length,
      totalProducts,
      currentPage: pageNumber,
      totalPages: Math.ceil(totalProducts / limitNumber),
      products
    });
  } catch (error) {
    next(error);
  }
};

// Get single product by ID
const getProductById = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID."
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true,
      status: "published"
    })
      .populate("category", "name slug")
      .populate("brand", "name slug")
      .populate("seller", "storeName");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found."
      });
    }

    res.status(200).json({
      success: true,
      message: "Product fetched successfully.",
      product
    });
  } catch (error) {
    next(error);
  }
};

// Get logged-in seller's products
const getMyProducts = async (req, res, next) => {
  try {
    const seller = await getApprovedSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Approved and active seller account required."
      });
    }

    const products = await Product.find({
      seller: seller._id
    })
      .populate("category", "name slug")
      .populate("brand", "name slug")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Your products fetched successfully.",
      count: products.length,
      products
    });
  } catch (error) {
    next(error);
  }
};

// Update seller's product
const updateProduct = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID."
      });
    }

    const seller = await getApprovedSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Approved and active seller account required."
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      seller: seller._id
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your store."
      });
    }

    const allowedFields = [
      "name",
      "description",
      "shortDescription",
      "category",
      "brand",
      "price",
      "discountPrice",
      "stock",
      "sku",
      "images",
      "specifications",
      "tags"
    ];

    // Reject unknown fields
    const invalidFields = Object.keys(req.body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Fields cannot be updated: ${invalidFields.join(", ")}`
      });
    }

    // Validate name
    if (req.body.name !== undefined) {
      if (
        typeof req.body.name !== "string" ||
        req.body.name.trim().length < 2 ||
        req.body.name.trim().length > 200
      ) {
        return res.status(400).json({
          success: false,
          message: "Product name must be between 2 and 200 characters."
        });
      }

      const newSlug = generateSlug(req.body.name);

      if (!newSlug) {
        return res.status(400).json({
          success: false,
          message: "Product name must contain valid English letters or numbers."
        });
      }

      // Check duplicate slug within the same seller
      const duplicate = await Product.findOne({
        seller: seller._id,
        slug: newSlug,
        _id: { $ne: product._id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "You already have another product with this name."
        });
      }

      product.name = req.body.name.trim();
      product.slug = newSlug;
    }

    // Validate description
    if (req.body.description !== undefined) {
      if (
        typeof req.body.description !== "string" ||
        !req.body.description.trim() ||
        req.body.description.trim().length > 5000
      ) {
        return res.status(400).json({
          success: false,
          message: "Description must be between 1 and 5000 characters."
        });
      }

      product.description = req.body.description.trim();
    }

    // Validate short description
    if (req.body.shortDescription !== undefined) {
      if (
        typeof req.body.shortDescription !== "string" ||
        req.body.shortDescription.length > 300
      ) {
        return res.status(400).json({
          success: false,
          message: "Short description must not exceed 300 characters."
        });
      }

      product.shortDescription = req.body.shortDescription.trim();
    }

    // Validate price
    if (req.body.price !== undefined) {
      if (
        typeof req.body.price !== "number" ||
        !Number.isFinite(req.body.price) ||
        req.body.price < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Price must be a valid non-negative number."
        });
      }

      product.price = req.body.price;
    }

    // Validate discount price
    if (req.body.discountPrice !== undefined) {
      if (
        req.body.discountPrice !== null &&
        (
          typeof req.body.discountPrice !== "number" ||
          !Number.isFinite(req.body.discountPrice) ||
          req.body.discountPrice < 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount price must be a valid non-negative number or null."
        });
      }

      product.discountPrice = req.body.discountPrice;
    }

    if (
      product.discountPrice !== null &&
      product.discountPrice !== undefined &&
      product.discountPrice >= product.price
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount price must be less than original price."
      });
    }

    // Validate stock
    if (req.body.stock !== undefined) {
      if (
        !Number.isInteger(req.body.stock) ||
        req.body.stock < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Stock must be a non-negative integer."
        });
      }

      product.stock = req.body.stock;
    }

    // Validate category
    if (req.body.category !== undefined) {
      const categoryExists = await validateCategory(req.body.category);

      if (!categoryExists) {
        return res.status(404).json({
          success: false,
          message: "Active category not found."
        });
      }

      product.category = req.body.category;
    }

    // Validate brand
    if (req.body.brand !== undefined) {
      if (req.body.brand === null || req.body.brand === "") {
        product.brand = null;
      } else {
        const brandExists = await validateBrand(req.body.brand);

        if (!brandExists) {
          return res.status(404).json({
            success: false,
            message: "Active brand not found."
          });
        }

        product.brand = req.body.brand;
      }
    }

    // Validate SKU
    if (req.body.sku !== undefined) {
      if (typeof req.body.sku !== "string") {
        return res.status(400).json({
          success: false,
          message: "SKU must be a string."
        });
      }

      product.sku = req.body.sku.trim().toUpperCase() || undefined;
    }

    // Validate images
    if (req.body.images !== undefined) {
      if (!Array.isArray(req.body.images)) {
        return res.status(400).json({
          success: false,
          message: "Images must be an array."
        });
      }

      product.images = req.body.images;
    }

    // Validate specifications
    if (req.body.specifications !== undefined) {
      if (!Array.isArray(req.body.specifications)) {
        return res.status(400).json({
          success: false,
          message: "Specifications must be an array."
        });
      }

      product.specifications = req.body.specifications;
    }

    // Validate tags
    if (req.body.tags !== undefined) {
      if (
        !Array.isArray(req.body.tags) ||
        !req.body.tags.every((tag) => typeof tag === "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Tags must be an array of strings."
        });
      }

      product.tags = req.body.tags;
    }

    await product.save();

    res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Product slug or SKU already exists."
      });
    }

    next(error);
  }
};

// Delete seller's product (soft delete)
const deleteProduct = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID."
      });
    }

    const seller = await getApprovedSeller(req.user._id);

    if (!seller) {
      return res.status(403).json({
        success: false,
        message: "Approved and active seller account required."
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      seller: seller._id
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found in your store."
      });
    }

    product.isActive = false;
    await product.save();

    res.status(200).json({
      success: true,
      message: "Product deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  getMyProducts,
  updateProduct,
  deleteProduct
};
