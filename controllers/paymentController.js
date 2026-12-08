
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

import Payment from "../models/paymentModel.js";
import Invoice from "../models/invoiceModel.js";

const roundMoney = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const generatePaymentReference = () =>
  `PAY-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

const syncInvoicePaymentStatus = async (invoice, session) => {
  const completedPayments = await Payment.find({
    invoice: invoice._id,
    status: "Completed",
  }).session(session);

  const amountPaid = roundMoney(
    completedPayments.reduce((sum, payment) => sum + payment.amount, 0)
  );

  invoice.amountPaid = amountPaid;

  if (amountPaid >= invoice.totalAmount) {
    invoice.amountPaid = roundMoney(invoice.totalAmount);
    invoice.paymentStatus = "Paid";
    invoice.status = "Paid";
  } else {
    invoice.paymentStatus =
      amountPaid > 0 ? "Partially Paid" : "Unpaid";

    // Preserve cancelled and draft invoice states.
    if (invoice.status === "Paid") {
      invoice.status = "Sent";
    }
  }

  await invoice.save({ session });
};

// Create payment
export const createPayment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { invoice: invoiceId, amount, paymentMethod, transactionId, notes } =
      req.body;

    if (!mongoose.isValidObjectId(invoiceId)) {
      return res.status(400).json({
        success: false,
        message: "A valid invoice ID is required",
      });
    }

    const paymentAmount = Number(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero",
      });
    }

    const allowedMethods = [
      "Cash",
      "UPI",
      "Bank Transfer",
      "Card",
      "Cheque",
      "Other",
    ];

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    let createdPayment;

    await session.withTransaction(async () => {
      const invoice = await Invoice.findById(invoiceId).session(session);

      if (!invoice) {
        throw new Error("Invoice not found");
      }

      if (["Draft", "Cancelled"].includes(invoice.status)) {
        throw new Error(
          "Payments can only be recorded against issued, non-cancelled invoices"
        );
      }

      const completedPayments = await Payment.find({
        invoice: invoice._id,
        status: "Completed",
      }).session(session);

      const alreadyPaid = roundMoney(
        completedPayments.reduce((sum, payment) => sum + payment.amount, 0)
      );

      const outstanding = roundMoney(invoice.totalAmount - alreadyPaid);

      if (paymentAmount > outstanding + 0.001) {
        throw new Error(
          `Payment exceeds outstanding balance of ${outstanding.toFixed(2)}`
        );
      }

      const payment = new Payment({
        paymentReference: generatePaymentReference(),
        invoice: invoice._id,
        customer: invoice.customer,
        amount: roundMoney(paymentAmount),
        paymentMethod,
        transactionId:
          typeof transactionId === "string" ? transactionId.trim() : "",
        notes: typeof notes === "string" ? notes.trim() : "",
        receivedBy: req.user._id,
      });

      await payment.save({ session });

      await syncInvoicePaymentStatus(invoice, session);

      createdPayment = payment;
    });

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      data: createdPayment,
    });
  } catch (error) {
    const statusCode =
      error.message === "Invoice not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
};

// Get all payments
export const getPayments = async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate("invoice", "invoiceNumber totalAmount paymentStatus")
      .populate("customer", "name company phone")
      .populate("receivedBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get a single payment
export const getPaymentById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID",
      });
    }

    const payment = await Payment.findById(req.params.id)
      .populate("invoice", "invoiceNumber totalAmount amountPaid paymentStatus")
      .populate("customer", "name company phone")
      .populate("receivedBy", "name email")
      .populate("reversedBy", "name email");

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get payments for one invoice
export const getInvoicePayments = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.invoiceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID",
      });
    }

    const invoice = await Invoice.findById(req.params.invoiceId);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found",
      });
    }

    const payments = await Payment.find({
      invoice: invoice._id,
    })
      .populate("receivedBy", "name email")
      .populate("reversedBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Reverse a payment instead of deleting financial history
export const reversePayment = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { reason } = req.body;

    if (typeof reason !== "string" || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "A reversal reason is required",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID",
      });
    }

    let reversedPayment;

    await session.withTransaction(async () => {
      const payment = await Payment.findById(req.params.id).session(session);

      if (!payment) {
        throw new Error("Payment not found");
      }

      if (payment.status === "Reversed") {
        throw new Error("Payment has already been reversed");
      }

      const invoice = await Invoice.findById(payment.invoice).session(session);

      if (!invoice) {
        throw new Error("Related invoice not found");
      }

      payment.status = "Reversed";
      payment.reversedBy = req.user._id;
      payment.reversedAt = new Date();
      payment.reversalReason = reason.trim();

      await payment.save({ session });
      await syncInvoicePaymentStatus(invoice, session);

      reversedPayment = payment;
    });

    return res.status(200).json({
      success: true,
      message: "Payment reversed successfully",
      data: reversedPayment,
    });
  } catch (error) {
    const statusCode =
      error.message === "Payment not found" ||
      error.message === "Related invoice not found"
        ? 404
        : 400;

    return res.status(statusCode).json({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
};
