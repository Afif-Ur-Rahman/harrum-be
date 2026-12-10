import { Router } from "express";

import { authMiddleware, requirePermission } from "@/middlewares";
import { catchAsync } from "@/utils/catch-async";

import { createLead, getLeads, updateLead } from "../controller";

const router = Router();

router.post("/", catchAsync(createLead));

router.use(authMiddleware);
router.use(requirePermission("leads"));

router.get("/", catchAsync(getLeads));
router.put("/:id", catchAsync(updateLead));

export { router as leadsRoutes };
