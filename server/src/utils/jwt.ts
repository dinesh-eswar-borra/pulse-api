import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

export interface AuthPayload {
  sub: string;
  jti: string;
  exp: number;
}

export function generateToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: "HS256",
    issuer: "pulseapi",
    audience: "pulseapi-client",
  });
}

export function verifyToken(token: string): AuthPayload {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: "pulseapi",
    audience: "pulseapi-client",
  });

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.jti !== "string" ||
    typeof payload.exp !== "number"
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    sub: payload.sub,
    jti: payload.jti,
    exp: payload.exp,
  };
}