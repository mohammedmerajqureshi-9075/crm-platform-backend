
import express from "express";

import {
  createSalesTeamMember,
  getSalesTeam,
  getSalesTeamMemberById,
  updateSalesTeamMember,
  deleteSalesTeamMember,
} from "../controllers/salesTeamController.js";

import { authMiddleware } from "../middleware/authMiddleware.js";
import { roleMiddleware } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Admin and Staff can view sales team
router.get("/", getSalesTeam);
router.get("/:id", getSalesTeamMemberById);

// Only Admin can manage sales team records
router.post("/", roleMiddleware("Admin"), createSalesTeamMember);
router.put("/:id", roleMiddleware("Admin"), updateSalesTeamMember);
router.delete("/:id", roleMiddleware("Admin"), deleteSalesTeamMember);

export default router;
