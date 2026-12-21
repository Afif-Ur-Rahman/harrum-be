import { Router } from "express";
import rateLimit from "express-rate-limit";

import { authMiddleware, requirePermission, uploadMiddleware } from "@/middlewares";

import {
  createAdminReview,
  createWebsiteReview,
  deleteReview,
  deleteReviewReply,
  getReviews,
  replyToReview,
} from "../controllers";

const upload = uploadMiddleware({
  destinationPath: "uploads/reviews",
  propertyName: "media",
  isMultiple: true,
  isOptional: true,
  maxFileSize: 5 * 1024 * 1024,
});

// Public submissions: 5 per IP every 15 minutes
const publicReviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ message: "Too many reviews submitted. Please try again later." });
  },
});

const router = Router();

// Public
router.get("/", getReviews);
router.post("/", publicReviewLimiter, upload, createWebsiteReview);

// Portal (admin / staff with the "reviews" permission)
router.post("/admin", authMiddleware, requirePermission("reviews"), upload, createAdminReview);
router.put("/:id/reply", authMiddleware, requirePermission("reviews"), replyToReview);
router.delete("/:id/reply", authMiddleware, requirePermission("reviews"), deleteReviewReply);
router.delete("/:id", authMiddleware, requirePermission("reviews"), deleteReview);

export { router as reviewRoutes };
