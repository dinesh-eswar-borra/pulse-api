import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import { MonitoredEndpoint } from "../models/MonitoredEndpoint.js";
import { MonitoringCheckResult } from "../models/MonitoringCheckResult.js";
import { withEndpointLock } from "../utils/endpointMutex.js";
import { AppError } from "../utils/AppError.js";
import { probeEndpoint } from "./monitorClient.js";

type Trigger = "initial" | "scheduled" | "manual";

const MAX_CONCURRENT = 5;
const MAX_QUEUE = 25;

let active = 0;

const queue: (() => void)[] = [];
const pending = new Set<string>();

export function availableCapacity(): number {
  return MAX_CONCURRENT - active + MAX_QUEUE - queue.length;
}

export function pendingEndpointIds(): string[] {
  return [...pending];
}

function runNext(): void {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    queue.shift()?.();
  }
}

async function executeCheck(
  id: string,
  userId: string,
  trigger: Trigger
) {
  const token = randomUUID();

  const endpoint = await withEndpointLock(id, async () => {
    const current = await MonitoredEndpoint.findOne({
      _id: id,
      userId,
    });

    if (!current) {
      throw new AppError(404, "NOT_FOUND", "Endpoint not found");
    }

    if (
      current.checkLockUntil &&
      current.checkLockUntil.getTime() > Date.now()
    ) {
      throw new AppError(
        409,
        "CHECK_IN_PROGRESS",
        "A check is already running"
      );
    }

    if (
      trigger === "manual" &&
      current.lastManualCheckAt &&
      Date.now() - current.lastManualCheckAt.getTime() < 30000
    ) {
      throw new AppError(
        429,
        "CHECK_COOLDOWN",
        "Please wait 30 seconds between manual checks"
      );
    }

    current.checkLockToken = token;
    current.checkLockUntil = new Date(Date.now() + 45000);

    if (trigger === "manual") {
      current.lastManualCheckAt = new Date();
    }

    await current.save();

    return current;
  });

  try {
    const result = await probeEndpoint(endpoint.url);
    const checkedAt = new Date();

    return await withEndpointLock(id, async () => {
      const session = await mongoose.startSession();

      try {
        return await session.withTransaction(async () => {
          const current = await MonitoredEndpoint.findOne({
            _id: id,
            userId,
            urlGeneration: endpoint.urlGeneration,
            checkLockToken: token,
          }).session(session);

          if (!current) {
            throw new AppError(
              409,
              "CHECK_CANCELLED",
              "Endpoint changed during monitoring"
            );
          }

          current.status = result.success ? "up" : "down";
          current.lastCheckedAt = checkedAt;
          current.lastResponseTime = result.responseTime;
          current.lastStatusCode = result.statusCode;
          current.lastFailureReason = result.failureReason;

          current.nextRunAt = new Date(
            checkedAt.getTime() +
              current.intervalMinutes * 60000
          );

          await current.save({ session });

          const records = await MonitoringCheckResult.create(
            [
              {
                endpointId: id,
                userId,
                urlGeneration: endpoint.urlGeneration,
                ...result,
                trigger,
                checkedAt,
                expiresAt: new Date(
                  checkedAt.getTime() + 30 * 86400000
                ),
              },
            ],
            { session }
          );

          return records[0];
        });
      } finally {
        await session.endSession();
      }
    });
  } finally {
    await withEndpointLock(id, async () => {
      await MonitoredEndpoint.updateOne(
        { _id: id, checkLockToken: token },
        {
          $set: {
            checkLockToken: null,
            checkLockUntil: null,
          },
        }
      );
    });
  }
}

export function dispatchCheck(
  id: string,
  userId: string,
  trigger: Trigger
) {
  if (pending.has(id)) {
    return Promise.reject(
      new AppError(
        409,
        "CHECK_IN_PROGRESS",
        "A check is already queued or running"
      )
    );
  }

  if (active >= MAX_CONCURRENT && queue.length >= MAX_QUEUE) {
    return Promise.reject(
      new AppError(
        503,
        "SERVICE_BUSY",
        "Monitoring is busy. Try again shortly."
      )
    );
  }

  pending.add(id);

  return new Promise<Awaited<ReturnType<typeof executeCheck>>>(
    (resolve, reject) => {
      const start = () => {
        active++;

        void executeCheck(id, userId, trigger)
          .then(resolve, reject)
          .finally(() => {
            active--;
            pending.delete(id);
            runNext();
          });
      };

      queue.push(start);
      runNext();
    }
  );
}
