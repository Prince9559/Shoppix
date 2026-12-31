
const Category = require("../models/Category");

// Create category
const createCategory = async (req, res, next) => {
  try {
    const { name, description, image, parentCategory, sortOrder } = req.body;

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Category name must be at least 2 characters long."
      });
    }

    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const existingCategory = await Category.findOne({
      slug
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category already exists."
      });
    }

    if (parentCategory) {
      const parent = await Category.findById(parentCategory);

      if (!parent) {
        return res.status(404).json({
          success: false,
          message: "Parent category not found."
        });
      }
    }

    const category = await Category.create({
      name: name.trim(),
      slug,
      description,
      image,
      parentCategory: parentCategory || null,
      sortOrder: sortOrder ?? 0
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Category with this name already exists."
      });
    }

    next(error);
  }
};

// Get all active categories
const getAllCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({
      isActive: true
    })
      .populate("parentCategory", "name slug")
      .sort({ sortOrder: 1, name: 1 });

    res.status(200).json({
      success: true,
      message: "Categories fetched successfully.",
      count: categories.length,
      categories
    });
  } catch (error) {
    next(error);
  }
};

// Get single category
const getCategoryById = async (req, res, next) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      isActive: true
    }).populate("parentCategory", "name slug");

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found."
      });
    }

    res.status(200).json({
      success: true,
      message: "Category fetched successfully.",
      category
    });
  } catch (error) {
    next(error);
  }
};

// Update category
const updateCategory = async (req, res, next) => {
  try {
    const { name, description, image, parentCategory, sortOrder, isActive } =
      req.body;

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found."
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
          message: "Category name must be between 2 and 100 characters."
        });
      }

      const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const duplicate = await Category.findOne({
        slug,
        _id: { $ne: category._id }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Another category already uses this name."
        });
      }

      category.name = name.trim();
      category.slug = slug;
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string."
        });
      }
      category.description = description.trim();
    }

    if (image !== undefined) {
      if (typeof image !== "string") {
        return res.status(400).json({
          success: false,
          message: "Image must be a string."
        });
      }
      category.image = image.trim();
    }

    if (parentCategory !== undefined) {
      if (parentCategory === null || parentCategory === "") {
        category.parentCategory = null;
      } else {
        if (parentCategory.toString() === category._id.toString()) {
          return res.status(400).json({
            success: false,
            message: "A category cannot be its own parent."
          });
        }

        const parent = await Category.findById(parentCategory);

        if (!parent) {
          return res.status(404).json({
            success: false,
            message: "Parent category not found."
          });
        }

        category.parentCategory = parentCategory;
      }
    }

    if (sortOrder !== undefined) {
      if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        return res.status(400).json({
          success: false,
          message: "Sort order must be a non-negative integer."
        });
      }
      category.sortOrder = sortOrder;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean."
        });
      }
      category.isActive = isActive;
    }

    await category.save();

    res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category
    });
  } catch (error) {
    next(error);
  }
};

// Delete category (soft delete)
const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found."
      });
    }

    const hasSubcategories = await Category.exists({
      parentCategory: category._id,
      isActive: true
    });

    if (hasSubcategories) {
      return res.status(400).json({
        success: false,
        message: "Delete or deactivate subcategories first."
      });
    }

    category.isActive = false;
    await category.save();

    res.status(200).json({
      success: true,
      message: "Category deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory
};
