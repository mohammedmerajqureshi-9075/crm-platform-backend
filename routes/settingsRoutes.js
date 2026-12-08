
import express from "express";

import {
  getSettings,
  updateSettings,
} from "../controllers/settingsController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Authentication required for all settings APIs
router.use(authMiddleware);

// GET /api/settings
// Fetch business settings
router.get("/", getSettings);

// PUT /api/settings
// Update business settings
router.put("/", updateSettings);

export default router;
