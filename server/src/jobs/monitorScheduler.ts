import cron from "node-cron";
import { env } from "../config/env.js";
import { MonitoredEndpoint } from "../models/MonitoredEndpoint.js";

import {
  dispatchCheck,
  availableCapacity,
  pendingEndpointIds,
} from "../services/monitorService.js";

let ticking = false;

async function tick(): Promise<void> {
  if (ticking || availableCapacity() <= 0) return;

  ticking = true;

  try {
    const now = new Date();

    const endpoints = await MonitoredEndpoint.find({
      _id: { $nin: pendingEndpointIds() },
      $and: [
        {
          $or: [
            { nextRunAt: { $lte: now } },
            { lastCheckedAt: null },
          ],
        },
        {
          $or: [
            { checkLockUntil: null },
            { checkLockUntil: { $lte: now } },
          ],
        },
      ],
    })
      .sort({ nextRunAt: 1 })
      .limit(availableCapacity())
      .lean();

    for (const endpoint of endpoints) {
      if (availableCapacity() <= 0) break;

      void dispatchCheck(
        endpoint._id.toString(),
        endpoint.userId.toString(),
        endpoint.lastCheckedAt ? "scheduled" : "initial"
      ).catch(() => {
        // A later scheduler tick can retry dispatch.
      });
    }
  } catch {
    console.error("Monitoring scheduler encountered an error");
  } finally {
    ticking = false;
  }
}

export function startMonitoringScheduler() {
  const task = cron.schedule(
    env.MONITOR_CRON_SCHEDULE,
    () => void tick()
  );

  void tick();

  console.log("PulseAPI monitoring scheduler started");

  return task;
}
