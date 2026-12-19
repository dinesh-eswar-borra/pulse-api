import mongoose from "mongoose";
import { env } from "./env.js";
import { User } from "../models/User.js";
import { MonitoredEndpoint } from "../models/MonitoredEndpoint.js";
import { MonitoringCheckResult } from "../models/MonitoringCheckResult.js";
import { RevokedToken } from "../models/RevokedToken.js";

export async function connectDB(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB connected successfully");
  console.log(`Database: ${mongoose.connection.name}`);

  await Promise.all([
    User.init(),
    MonitoredEndpoint.init(),
    MonitoringCheckResult.init(),
    RevokedToken.init(),
  ]);

  console.log("All database models and indexes initialized");
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}