import mongoose from "mongoose";
import { MonitoredEndpoint } from "../models/MonitoredEndpoint.js";
import { MonitoringCheckResult } from "../models/MonitoringCheckResult.js";
import { AppError } from "../utils/AppError.js";
import { withEndpointLock } from "../utils/endpointMutex.js";

import type {
  CreateEndpointInput,
  UpdateEndpointInput,
} from "../validators/endpointValidator.js";

function validateId(id: string): void {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(400, "INVALID_ID", "Invalid endpoint ID");
  }
}

export async function createEndpoint(
  userId: string,
  input: CreateEndpointInput
) {
  return withEndpointLock(`user:${userId}`, async () => {
    const count = await MonitoredEndpoint.countDocuments({ userId });

    if (count >= 10) {
      throw new AppError(
        409,
        "ENDPOINT_LIMIT",
        "You can monitor a maximum of 10 endpoints"
      );
    }

    return MonitoredEndpoint.create({
      userId,
      ...input,
      status: "pending",
      nextRunAt: new Date(
        Date.now() + input.intervalMinutes * 60000
      ),
    });
  });
}

export async function listEndpoints(userId: string) {
  return MonitoredEndpoint.find({ userId })
    .select("-checkLockToken -checkLockUntil")
    .sort({ createdAt: -1 })
    .lean();
}

export async function getEndpoint(userId: string, id: string) {
  validateId(id);

  const endpoint = await MonitoredEndpoint.findOne({
    _id: id,
    userId,
  }).select("-checkLockToken -checkLockUntil");

  if (!endpoint) {
    throw new AppError(404, "NOT_FOUND", "Endpoint not found");
  }

  return endpoint;
}

export async function updateEndpoint(
  userId: string,
  id: string,
  input: UpdateEndpointInput
) {
  validateId(id);

  return withEndpointLock(id, async () => {
    const session = await mongoose.startSession();

    try {
      return await session.withTransaction(async () => {
        const endpoint = await MonitoredEndpoint.findOne({
          _id: id,
          userId,
        }).session(session);

        if (!endpoint) {
          throw new AppError(404, "NOT_FOUND", "Endpoint not found");
        }

        if (input.name !== undefined) endpoint.name = input.name;

        if (input.description !== undefined) {
          endpoint.description = input.description;
        }

        if (input.intervalMinutes !== undefined) {
          endpoint.intervalMinutes = input.intervalMinutes;
          endpoint.nextRunAt = new Date(
            Date.now() + input.intervalMinutes * 60000
          );
        }

        if (input.url !== undefined && input.url !== endpoint.url) {
          if (!input.confirmUrlChange) {
            throw new AppError(
              409,
              "CONFIRM_URL_CHANGE",
              "Changing the URL will clear monitoring history"
            );
          }

          endpoint.url = input.url;
          endpoint.urlGeneration += 1;
          endpoint.status = "pending";
          endpoint.lastCheckedAt = null;
          endpoint.lastResponseTime = null;
          endpoint.lastStatusCode = null;
          endpoint.lastFailureReason = null;
          endpoint.lastManualCheckAt = null;
          endpoint.checkLockUntil = null;
          endpoint.checkLockToken = null;
          endpoint.nextRunAt = new Date(
            Date.now() + endpoint.intervalMinutes * 60000
          );

          await MonitoringCheckResult.deleteMany({
            endpointId: id,
            userId,
          }).session(session);
        }

        await endpoint.save({ session });

        return endpoint;
      });
    } finally {
      await session.endSession();
    }
  });
}

export async function deleteEndpoint(userId: string, id: string) {
  validateId(id);

  return withEndpointLock(id, async () => {
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        const endpoint = await MonitoredEndpoint.findOneAndDelete({
          _id: id,
          userId,
        }).session(session);

        if (!endpoint) {
          throw new AppError(404, "NOT_FOUND", "Endpoint not found");
        }

        await MonitoringCheckResult.deleteMany({
          endpointId: id,
          userId,
        }).session(session);
      });
    } finally {
      await session.endSession();
    }
  });
}
