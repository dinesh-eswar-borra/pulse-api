import { Router } from "express";
import * as controller from "../controllers/endpointController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  requireTrustedOrigin,
  requireCsrf,
} from "../middleware/csrfMiddleware.js";

const router = Router();

router.use(requireAuth);
router.use(requireTrustedOrigin);
router.use(requireCsrf);

router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.getOne);
router.patch("/:id", controller.update);
router.delete("/:id", controller.remove);

router.post("/:id/check", controller.checkNow);

export default router;
