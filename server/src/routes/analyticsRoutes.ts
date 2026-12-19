import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/authMiddleware.js";
import { AppError } from "../utils/AppError.js";
import {
  getDashboard,
  getHistory,
} from "../services/analyticsService.js";

const router = Router();

const periodSchema = z.enum(["24h", "7d"]).default("24h");

const pageSchema = z.coerce.number()
  .int()
  .min(1)
  .max(10000)
  .default(1);

router.use(requireAuth);

router.get("/dashboard", async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const period = periodSchema.parse(req.query.period);
    const data = await getDashboard(req.auth.sub, period);

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get("/history/:id", async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const period = periodSchema.parse(req.query.period);
    const page = pageSchema.parse(req.query.page);

    const data = await getHistory(
      req.auth.sub,
      req.params.id,
      period,
      page
    );

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
