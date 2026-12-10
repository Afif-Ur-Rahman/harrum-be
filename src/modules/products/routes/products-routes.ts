import { Router } from "express";

import { authMiddleware, optionalAuthMiddleware, requirePermission } from "@/middlewares";

import {
  createProduct,
  deleteProduct,
  getProductBySlug,
  getProducts,
  updateProduct,
} from "../controllers";

const router = Router();

router.get("/", optionalAuthMiddleware, getProducts);
router.get("/slug/:slug", optionalAuthMiddleware, getProductBySlug);

// Admin: requires login and the "stocks" permission
router.post("/", authMiddleware, requirePermission("stocks"), createProduct);
router.put("/:id", authMiddleware, requirePermission("stocks"), updateProduct);
router.delete("/:id", authMiddleware, requirePermission("stocks"), deleteProduct);

export { router as productRoutes };
