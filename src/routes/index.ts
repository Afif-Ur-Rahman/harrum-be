import { Router } from "express";

import { rateLimiter } from "@/middlewares/security-middleware";
import {
  userRoutes,
  profileRoutes,
  stockRoutes,
  orderRoutes,
  customerRoutes,
  receiptRoutes,
  employeeRoutes,
  vendorRoutes,
  billRoutes,
  expenseRoutes,
  dashboardRoutes,
  permissionRoutes,
  productRoutes,
  leadsRoutes,
  reviewRoutes,
} from "@/modules";
import { authRoutes } from "@/modules/auth/routes";
import { settingRoutes } from "@/modules/setting/routes";

const router = Router();

router.get("/", (_req, res) => {
  res.json({ message: "Welcome to the Harrum Cloth House API" });
});

router.use("/api/auth", rateLimiter, authRoutes);
router.use("/api/users", userRoutes);

router.use("/api/dashboard", dashboardRoutes);

router.use("/api/setting", settingRoutes);
router.use("/api/employee", employeeRoutes);

router.use("/api/permissions", permissionRoutes);

router.use("/api/profile", profileRoutes);

router.use("/api/stock", stockRoutes);

router.use("/api/orders", orderRoutes);

router.use("/api/customers", customerRoutes);

router.use("/api/vendors", vendorRoutes);

router.use("/api/bills", billRoutes);

router.use("/api/receipts", receiptRoutes);

router.use("/api/expenses", expenseRoutes);

router.use("/api/products", productRoutes);

router.use("/api/leads", leadsRoutes);

router.use("/api/reviews", reviewRoutes);

export { router as routes };
