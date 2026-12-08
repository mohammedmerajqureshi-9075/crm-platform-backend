
import Settings from "../models/settingsModel.js";

const defaultSettings = {
  settingsKey: "business",

  // Business Profile
  businessName: "DistribuFlow Distributors",
  ownerName: "Business Owner",
  email: "business@example.com",
  phone: "",
  address: "",
  city: "Nanded",
  state: "Maharashtra",
  pincode: "",
  gstin: "",

  // Invoice & Tax
  currency: "INR",
  invoicePrefix: "INV-",
  nextInvoiceNumber: "1025",
  taxRate: 18,
  paymentTerms: 15,

  // Notifications
  notifications: {
    lowStock: true,
    pendingPayments: true,
    invoiceUpdates: true,
    salesReports: false,
  },
};

// GET SETTINGS
export const getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne({
      settingsKey: "business",
    });

    // Create default settings if not found
    if (!settings) {
      settings = await Settings.create(defaultSettings);
    }

    return res.status(200).json({
      success: true,
      message: "Settings fetched successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Get Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch settings",
      error: error.message,
    });
  }
};

// UPDATE SETTINGS
export const updateSettings = async (req, res) => {
  try {
    const {
      businessName,
      ownerName,
      email,
      phone,
      address,
      city,
      state,
      pincode,
      gstin,
      currency,
      invoicePrefix,
      nextInvoiceNumber,
      taxRate,
      paymentTerms,
      notifications,
    } = req.body;

    // -----------------------------
    // VALIDATION
    // -----------------------------

    if (
      taxRate !== undefined &&
      (
        !Number.isFinite(Number(taxRate)) ||
        Number(taxRate) < 0 ||
        Number(taxRate) > 100
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Tax rate must be between 0 and 100",
      });
    }

    if (
      nextInvoiceNumber !== undefined &&
      (
        !/^\d+$/.test(String(nextInvoiceNumber)) ||
        Number(nextInvoiceNumber) < 1
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Next invoice number must be a positive integer",
      });
    }

    if (
      paymentTerms !== undefined &&
      (
        !Number.isFinite(Number(paymentTerms)) ||
        Number(paymentTerms) < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment terms must be a valid non-negative number",
      });
    }

    if (
      gstin !== undefined &&
      gstin !== "" &&
      !/^[0-9A-Z]{15}$/.test(
        String(gstin).trim().toUpperCase()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "GSTIN must contain exactly 15 alphanumeric characters",
      });
    }

    // -----------------------------
    // PREPARE UPDATE DATA
    // -----------------------------

    const updateData = {};

    const allowedFields = [
      "businessName",
      "ownerName",
      "email",
      "phone",
      "address",
      "city",
      "state",
      "pincode",
      "gstin",
      "currency",
      "invoicePrefix",
      "nextInvoiceNumber",
      "taxRate",
      "paymentTerms",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    // Convert numeric fields
    if (updateData.taxRate !== undefined) {
      updateData.taxRate = Number(updateData.taxRate);
    }

    if (updateData.paymentTerms !== undefined) {
      updateData.paymentTerms = Number(updateData.paymentTerms);
    }

    if (updateData.nextInvoiceNumber !== undefined) {
      updateData.nextInvoiceNumber = String(
        updateData.nextInvoiceNumber
      );
    }

    // Normalize email
    if (updateData.email !== undefined) {
      updateData.email = String(updateData.email)
        .trim()
        .toLowerCase();
    }

    // Normalize GSTIN
    if (updateData.gstin !== undefined) {
      updateData.gstin = String(updateData.gstin)
        .trim()
        .toUpperCase();
    }

    // -----------------------------
    // NOTIFICATION VALIDATION
    // -----------------------------

    if (notifications !== undefined) {
      if (
        typeof notifications !== "object" ||
        notifications === null ||
        Array.isArray(notifications)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid notifications data",
        });
      }

      const allowedNotifications = [
        "lowStock",
        "pendingPayments",
        "invoiceUpdates",
        "salesReports",
      ];

      for (const field of allowedNotifications) {
        if (notifications[field] !== undefined) {
          if (typeof notifications[field] !== "boolean") {
            return res.status(400).json({
              success: false,
              message: `${field} must be true or false`,
            });
          }

          updateData[`notifications.${field}`] =
            notifications[field];
        }
      }
    }

    // -----------------------------
    // FIND OR CREATE SETTINGS
    // -----------------------------

    let settings = await Settings.findOne({
      settingsKey: "business",
    });

    if (!settings) {
      settings = await Settings.create(defaultSettings);
    }

    // -----------------------------
    // UPDATE SETTINGS
    // -----------------------------

    settings = await Settings.findOneAndUpdate(
      {
        settingsKey: "business",
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Settings updated successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Update Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update settings",
      error: error.message,
    });
  }
};
