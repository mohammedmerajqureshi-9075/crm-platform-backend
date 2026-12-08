
import express from "express";

import {
  createPayment,
  getPayments,
  getPaymentById,
  getInvoicePayments,
  reversePayment,
} from "../controllers/paymentController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// View payment records
router.get("/", getPayments);
router.get("/invoice/:invoiceId", getInvoicePayments);
router.get("/:id", getPaymentById);

// Admin and Staff can record payments
router.post(
  "/",
  roleMiddleware("Admin", "Staff"),
  createPayment
);

// Only Admin can reverse a payment
router.patch(
  "/:id/reverse",
  roleMiddleware("Admin"),
  reversePayment
);

export default router;
