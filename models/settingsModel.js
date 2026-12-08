import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    settingsKey: {
      type: String,
      default: "business",
      unique: true,
    },

    // Business Profile
    businessName: {
      type: String,
      default: "DistribuFlow Distributors",
      trim: true,
    },
    ownerName: {
      type: String,
      default: "Business Owner",
      trim: true,
    },
    email: {
      type: String,
      default: "business@example.com",
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    address: {
      type: String,
      default: "",
      trim: true,
    },
    city: {
      type: String,
      default: "Nanded",
      trim: true,
    },
    state: {
      type: String,
      default: "Maharashtra",
      trim: true,
    },
    pincode: {
      type: String,
      default: "",
      trim: true,
    },
    gstin: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },

    // Invoice & Tax
    currency: {
      type: String,
      default: "INR",
    },
    invoicePrefix: {
      type: String,
      default: "INV-",
      trim: true,
    },
    nextInvoiceNumber: {
      type: String,
      default: "1025",
      trim: true,
    },
    taxRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    paymentTerms: {
      type: Number,
      default: 15,
      min: 0,
    },

    // Notifications
    notifications: {
      lowStock: {
        type: Boolean,
        default: true,
      },
      pendingPayments: {
        type: Boolean,
        default: true,
      },
      invoiceUpdates: {
        type: Boolean,
        default: true,
      },
      salesReports: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

const Settings = mongoose.model("Settings", settingsSchema);

export default Settings;