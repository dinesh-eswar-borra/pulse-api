import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function requireTrustedOrigin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const origin = req.get("origin");
  const referer = req.get("referer");

  let source: string | undefined = origin;

  if (!source && referer) {
    try {
      source = new URL(referer).origin;
    } catch {
      source = undefined;
    }
  }

  if (source !== new URL(env.CLIENT_ORIGIN).origin) {
    next(
      new AppError(
        403,
        "INVALID_ORIGIN",
        "Request origin is not allowed"
      )
    );
    return;
  }

  next();
}

export function requireCsrf(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const cookie = req.cookies?.pulseapi_csrf;
  const header = req.get("X-CSRF-Token");

  if (
    typeof cookie !== "string" ||
    typeof header !== "string" ||
    !/^[a-f0-9]{64}$/.test(cookie) ||
    !/^[a-f0-9]{64}$/.test(header) ||
    !timingSafeEqual(
      Buffer.from(cookie),
      Buffer.from(header)
    )
  ) {
    next(
      new AppError(
        403,
        "INVALID_CSRF_TOKEN",
        "Security validation failed"
      )
    );
    return;
  }

  next();
}
