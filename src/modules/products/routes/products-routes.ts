import { Router } from "express";

import {
  authMiddleware,
  optionalAuthMiddleware,
  requirePermission,
  uploadMiddleware,
} from "@/middlewares";

import {
  createProduct,
  deleteProduct,
  getProductBySlug,
  getProducts,
  updateProduct,
} from "../controllers";

const multipleUploadHelper = uploadMiddleware({
  destinationPath: "uploads/products",
  propertyName: "media",
  isMultiple: true,
});

const optionalMultipleUploadHelper = uploadMiddleware({
  destinationPath: "uploads/products",
  propertyName: "media",
  isMultiple: true,
  isOptional: true,
});

const router = Router();

router.get("/", optionalAuthMiddleware, getProducts);
router.get("/slug/:slug", optionalAuthMiddleware, getProductBySlug);

router.post("/", authMiddleware, requirePermission("stocks"), multipleUploadHelper, createProduct);
router.put(
  "/:id",
  authMiddleware,
  requirePermission("products"),
  optionalMultipleUploadHelper,
  updateProduct,
);
router.delete("/:id", authMiddleware, requirePermission("products"), deleteProduct);

export { router as productRoutes };
