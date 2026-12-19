import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { verifyToken } from "../utils/jwt.js";
import type { AuthPayload } from "../utils/jwt.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.pulseapi_token;

    if (typeof token !== "string") {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Authentication required"
      );
    }

    let payload: AuthPayload;

    try {
      payload = verifyToken(token);
    } catch {
      throw new AppError(
        401,
        "INVALID_TOKEN",
        "Invalid or expired session"
      );
    }

    const revoked = await RevokedToken.exists({
      jti: payload.jti,
    });

    if (revoked) {
      throw new AppError(
        401,
        "SESSION_REVOKED",
        "Session has expired"
      );
    }

    const user = await User.exists({
      _id: payload.sub,
    });

    if (!user) {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Authentication required"
      );
    }

    req.auth = payload;

    next();
  } catch (error) {
    next(error);
  }
}