
import express from "express";

import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from "../controllers/productController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Both Admin and Staff can view products.
router.get("/", getProducts);
router.get("/:id", getProductById);

// Only Admin can manage the product catalogue.
router.post("/", roleMiddleware("Admin"), createProduct);
router.put("/:id", roleMiddleware("Admin"), updateProduct);
router.delete("/:id", roleMiddleware("Admin"), deleteProduct);

export default router;
