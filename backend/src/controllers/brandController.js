
const Brand = require("../models/Brand");

// Create brand
const createBrand = async (req, res, next) => {
  try {
    const { name, description, logo, website, sortOrder } = req.body;

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Brand name must be at least 2 characters long."
      });
    }

    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const existingBrand = await Brand.findOne({ slug });

    if (existingBrand) {
      return res.status(409).json({
        success: false,
        message: "Brand already exists."
      });
    }

    const brand = await Brand.create({
      name: name.trim(),
      slug,
      description,
      logo,
      website,
      sortOrder: sortOrder ?? 0
    });

    res.status(201).json({
      success: true,
      message: "Brand created successfully.",
      brand
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Brand with this name already exists."
      });
    }

    next(error);
  }
};

// Get all active brands
const getAllBrands = async (req, res, next) => {
  try {
    const brands = await Brand.find({
      isActive: true
    }).sort({ sortOrder: 1, name: 1 });

    res.status(200).json({
      success: true,
      message: "Brands fetched successfully.",
      count: brands.length,
      brands
    });
  } catch (error) {
    next(error);
  }
};

// Get single brand
const getBrandById = async (req, res, next) => {
  try {
    const brand = await Brand.findOne({
      _id: req.params.id,
      isActive: true
    });

    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found."
      });
    }

    res.status(200).json({
      success: true,
      message: "Brand fetched successfully.",
      brand
    });
  } catch (error) {
    next(error);
  }
};

// Update brand
const updateBrand = async (req, res, next) => {
  try {
    const { name, description, logo, website, sortOrder, isActive } = req.body;

    const brand = await Brand.findById(req.params.id);

    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found."
      });
    }

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Brand name must be between 2 and 100 characters."
        });
      }

      const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const duplicate = await Brand.findOne({
        slug,
        _id: { $ne: brand._id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Another brand already uses this name."
        });
      }

      brand.name = name.trim();
      brand.slug = slug;
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string."
        });
      }
      brand.description = description.trim();
    }

    if (logo !== undefined) {
      if (typeof logo !== "string") {
        return res.status(400).json({
          success: false,
          message: "Logo must be a string."
        });
      }
      brand.logo = logo.trim();
    }

    if (website !== undefined) {
      if (typeof website !== "string") {
        return res.status(400).json({
          success: false,
          message: "Website must be a string."
        });
      }
      brand.website = website.trim();
    }

    if (sortOrder !== undefined) {
      if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        return res.status(400).json({
          success: false,
          message: "Sort order must be a non-negative integer."
        });
      }
      brand.sortOrder = sortOrder;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean."
        });
      }
      brand.isActive = isActive;
    }

    await brand.save();

    res.status(200).json({
      success: true,
      message: "Brand updated successfully.",
      brand
    });
  } catch (error) {
    next(error);
  }
};

// Delete brand (soft delete)
const deleteBrand = async (req, res, next) => {
  try {
    const brand = await Brand.findById(req.params.id);

    if (!brand) {
      return res.status(404).json({
        success: false,
        message: "Brand not found."
      });
    }

    brand.isActive = false;
    await brand.save();

    res.status(200).json({
      success: true,
      message: "Brand deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBrand,
  getAllBrands,
  getBrandById,
  updateBrand,
  deleteBrand
};
