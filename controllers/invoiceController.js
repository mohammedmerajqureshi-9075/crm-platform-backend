
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

import Invoice from "../models/invoiceModel.js";
import Customer from "../models/customerModel.js";
import Product from "../models/productModel.js";

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const generateInvoiceNumber = () =>
  `INV-${Date.now()}-${randomBytes(2).toString("hex").toUpperCase()}`;

const buildInvoiceData = async (body) => {
  const {
    customer: customerId,
    items,
    discountAmount = 0,
    taxPercent = 0,
    dueDate,
    notes = "",
  } = body;

  if (!mongoose.isValidObjectId(customerId)) {
    throw new Error("A valid customer ID is required");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Invoice must contain at least one product");
  }

  if (
    !Number.isFinite(Number(discountAmount)) ||
    Number(discountAmount) < 0
  ) {
    throw new Error("Discount must be a non-negative number");
  }

  if (
    !Number.isFinite(Number(taxPercent)) ||
    Number(taxPercent) < 0 ||
    Number(taxPercent) > 100
  ) {
    throw new Error("Tax percentage must be between 0 and 100");
  }

  if (!dueDate || Number.isNaN(Date.parse(dueDate))) {
    throw new Error("A valid due date is required");
  }

  const customer = await Customer.findById(customerId);

  if (!customer) {
    throw new Error("Customer not found");
  }

  const invoiceItems = [];

  for (const item of items) {
    if (!mongoose.isValidObjectId(item.product)) {
      throw new Error("Every invoice item needs a valid product ID");
    }

    const quantity = Number(item.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error("Product quantity must be a positive whole number");
    }

    const product = await Product.findById(item.product);

    if (!product) {
      throw new Error(`Product not found: ${item.product}`);
    }

    if (product.status !== "Active") {
      throw new Error(`Product is inactive: ${product.name}`);
    }

    const unitPrice = roundMoney(product.price);

    invoiceItems.push({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      quantity,
      unitPrice,
      lineTotal: roundMoney(unitPrice * quantity),
    });
  }

  const subtotal = roundMoney(
    invoiceItems.reduce((sum, item) => sum + item.lineTotal, 0)
  );

  const discount = roundMoney(Number(discountAmount));

  if (discount > subtotal) {
    throw new Error("Discount cannot exceed the subtotal");
  }

  const taxableAmount = roundMoney(subtotal - discount);
  const tax = roundMoney(taxableAmount * (Number(taxPercent) / 100));
  const totalAmount = roundMoney(taxableAmount + tax);

  return {
    customer: customer._id,
    customerName: customer.name,
    customerEmail: customer.email || "",
    customerAddress: customer.address || "",
    items: invoiceItems,
    subtotal,
    discountAmount: discount,
    taxPercent: Number(taxPercent),
    taxAmount: tax,
    totalAmount,
    dueDate: new Date(dueDate),
    notes: typeof notes === "string" ? notes.trim() : "",
  };
};

// Create invoice
export const createInvoice = async (req, res) => {
  try {
    const invoiceData = await buildInvoiceData(req.body);

    const invoice = await Invoice.create({
      ...invoiceData,
      invoiceNumber: generateInvoiceNumber(),
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      data: invoice,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all invoices
export const getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find()
      .populate("customer", "name company phone email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: invoices.length,
      data: invoices,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get one invoice
export const getInvoiceById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID",
      });
    }

    const invoice = await Invoice.findById(req.params.id)
      .populate("customer", "name company phone email");

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update a draft invoice
export const updateInvoice = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID",
      });
    }

    const existingInvoice = await Invoice.findById(req.params.id);

    if (!existingInvoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    if (existingInvoice.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft invoices can be edited",
      });
    }

    const invoiceData = await buildInvoiceData(req.body);

    existingInvoice.set(invoiceData);
    await existingInvoice.save();

    return res.status(200).json({
      success: true,
      message: "Invoice updated successfully",
      data: existingInvoice,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete a draft invoice
export const deleteInvoice = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID",
      });
    }

    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    if (invoice.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft invoices can be deleted",
      });
    }

    await invoice.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Draft invoice deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


export const issueInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    if (invoice.status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only draft invoices can be issued",
      });
    }

    invoice.status = "Sent";
    await invoice.save();

    return res.status(200).json({
      success: true,
      message: "Invoice issued successfully",
      data: invoice,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};