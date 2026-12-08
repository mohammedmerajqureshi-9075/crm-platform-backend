import express from "express";

import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  issueInvoice,
} from "../controllers/invoiceController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", getInvoices);
router.get("/:id", getInvoiceById);

router.post(
  "/",
  roleMiddleware("Admin", "Staff"),
  createInvoice
);

router.put(
  "/:id",
  roleMiddleware("Admin", "Staff"),
  updateInvoice
);

router.patch(
  "/:id/issue",
  roleMiddleware("Admin"),
  issueInvoice
);

router.delete(
  "/:id",
  roleMiddleware("Admin"),
  deleteInvoice
);

export default router;
