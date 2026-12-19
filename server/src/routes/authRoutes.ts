import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  register,
  login,
  logout,
  me,
} from "../controllers/authController.js";

import { requireAuth } from "../middleware/authMiddleware.js";
import {
  requireCsrf,
  requireTrustedOrigin,
} from "../middleware/csrfMiddleware.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: "TOO_MANY_REQUESTS",
    message: "Too many attempts. Please try again later.",
  },
});

router.post("/register", authLimiter, requireTrustedOrigin, register);
router.post("/login", authLimiter, requireTrustedOrigin, login);

router.post(
  "/logout",
  requireTrustedOrigin,
  requireAuth,
  requireCsrf,
  logout
);

router.get("/me", requireAuth, me);

export default router;
