
import express from "express";

import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
} from "../controllers/customerController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All customer routes require a valid login.
router.use(authMiddleware);

// Admin and Staff can view customers.
router.get("/", getCustomers);
router.get("/:id", getCustomerById);

// Admin and Staff can create and update customers.
router.post(
  "/",
  roleMiddleware("Admin", "Staff"),
  createCustomer
);

router.put(
  "/:id",
  roleMiddleware("Admin", "Staff"),
  updateCustomer
);

// Only Admin can delete customers.
router.delete(
  "/:id",
  roleMiddleware("Admin"),
  deleteCustomer
);

export default router;
