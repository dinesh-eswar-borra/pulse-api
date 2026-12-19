import bcrypt from "bcrypt";
import { User } from "../models/User.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { AppError } from "../utils/AppError.js";
import { generateToken } from "../utils/jwt.js";

import type { AuthPayload } from "../utils/jwt.js";
import type {
  RegisterInput,
  LoginInput,
} from "../validators/authValidator.js";

export async function registerUser(input: RegisterInput) {
  const existingUser = await User.findOne({
    email: input.email,
  });

  if (existingUser) {
    throw new AppError(
      409,
      "EMAIL_EXISTS",
      "An account with this email already exists"
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      },
      token: generateToken(user._id.toString()),
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError(
        409,
        "EMAIL_EXISTS",
        "An account with this email already exists"
      );
    }

    throw error;
  }
}

export async function loginUser(input: LoginInput) {
  const user = await User.findOne({
    email: input.email,
  }).select("+passwordHash");

  const validPassword = user
    ? await bcrypt.compare(input.password, user.passwordHash)
    : false;

  if (!user || !validPassword) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password"
    );
  }

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    },
    token: generateToken(user._id.toString()),
  };
}

export async function logoutUser(payload: AuthPayload) {
  await RevokedToken.updateOne(
    { jti: payload.jti },
    {
      $setOnInsert: {
        jti: payload.jti,
        expiresAt: new Date(payload.exp * 1000),
      },
    },
    { upsert: true }
  );
}

export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError(
      404,
      "USER_NOT_FOUND",
      "User not found"
    );
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  };
}