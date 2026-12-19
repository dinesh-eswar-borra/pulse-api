import type { Response, CookieOptions } from "express";
import { randomBytes } from "node:crypto";
import { env } from "../config/env.js";

const cookieOptions: CookieOptions = {
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
};

export function setAuthCookies(
  res: Response,
  token: string
): void {
  const csrfToken = randomBytes(32).toString("hex");

  res.cookie("pulseapi_token", token, {
    ...cookieOptions,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.cookie("pulseapi_csrf", csrfToken, {
    ...cookieOptions,
    httpOnly: false,
    maxAge: 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie("pulseapi_token", {
    ...cookieOptions,
    httpOnly: true,
  });

  res.clearCookie("pulseapi_csrf", {
    ...cookieOptions,
    httpOnly: false,
  });
}