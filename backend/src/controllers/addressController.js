
const mongoose = require("mongoose");
const Address = require("../models/Address");

// Get all addresses of logged-in user
const getAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({
      user: req.user._id
    }).sort({ isDefault: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Addresses fetched successfully.",
      count: addresses.length,
      addresses
    });
  } catch (error) {
    next(error);
  }
};

// Add new address
const addAddress = async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      addressType,
      isDefault
    } = req.body;

    if (
      !fullName ||
      !phone ||
      !addressLine1 ||
      !city ||
      !state ||
      !postalCode
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required address fields."
      });
    }

    if (
      addressType &&
      !["home", "office", "other"].includes(addressType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid address type."
      });
    }

    const shouldBeDefault =
      isDefault === true ||
      (await Address.countDocuments({ user: req.user._id })) === 0;

    if (shouldBeDefault) {
      await Address.updateMany(
        { user: req.user._id },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      user: req.user._id,
      fullName,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country: country || "India",
      addressType: addressType || "home",
      isDefault: shouldBeDefault
    });

    res.status(201).json({
      success: true,
      message: "Address added successfully.",
      address
    });
  } catch (error) {
    next(error);
  }
};

// Update existing address
const updateAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID."
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    const allowedFields = [
      "fullName",
      "phone",
      "addressLine1",
      "addressLine2",
      "city",
      "state",
      "postalCode",
      "country",
      "addressType"
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        address[field] = req.body[field];
      }
    });

    if (
      address.addressType &&
      !["home", "office", "other"].includes(address.addressType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid address type."
      });
    }

    if (
      !address.fullName ||
      !address.phone ||
      !address.addressLine1 ||
      !address.city ||
      !address.state ||
      !address.postalCode
    ) {
      return res.status(400).json({
        success: false,
        message: "Required address fields cannot be empty."
      });
    }

    await address.save();

    res.status(200).json({
      success: true,
      message: "Address updated successfully.",
      address
    });
  } catch (error) {
    next(error);
  }
};

// Set default address
const setDefaultAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID."
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    await Address.updateMany(
      { user: req.user._id },
      { $set: { isDefault: false } }
    );

    address.isDefault = true;
    await address.save();

    res.status(200).json({
      success: true,
      message: "Default address updated successfully.",
      address
    });
  } catch (error) {
    next(error);
  }
};

// Delete address
const deleteAddress = async (req, res, next) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID."
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found."
      });
    }

    const wasDefault = address.isDefault;

    await address.deleteOne();

    // If default address was deleted, assign another address as default
    if (wasDefault) {
      const nextAddress = await Address.findOne({
        user: req.user._id
      }).sort({ createdAt: -1 });

      if (nextAddress) {
        nextAddress.isDefault = true;
        await nextAddress.save();
      }
    }

    res.status(200).json({
      success: true,
      message: "Address deleted successfully."
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress
};
