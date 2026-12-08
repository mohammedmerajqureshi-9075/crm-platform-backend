
import express from "express";

import {
  getDashboardReport,
  getSalesReport,
  getPaymentsReport,
  getTopProductsReport,
} from "../controllers/reportController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/dashboard", getDashboardReport);
router.get("/sales", getSalesReport);
router.get("/payments", getPaymentsReport);
router.get("/top-products", getTopProductsReport);

export default router;
