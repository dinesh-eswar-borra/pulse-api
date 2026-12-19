import { MonitoredEndpoint } from "../models/MonitoredEndpoint.js";
import { MonitoringCheckResult } from "../models/MonitoringCheckResult.js";
import { getEndpoint } from "./endpointService.js";

export type Period = "24h" | "7d";

function periodStart(period: Period): Date {
  return new Date(
    Date.now() - (period === "7d" ? 7 : 1) * 86400000
  );
}

function isStale(endpoint: {
  lastCheckedAt?: Date | null;
  intervalMinutes: number;
}): boolean {
  return endpoint.lastCheckedAt != null &&
    Date.now() - endpoint.lastCheckedAt.getTime() >
      endpoint.intervalMinutes * 60000 + 30000;
}

export async function getDashboard(
  userId: string,
  period: Period
) {
  const [endpoints, checks] = await Promise.all([
    MonitoredEndpoint.find({ userId })
      .select("-checkLockToken -checkLockUntil")
      .sort({ createdAt: -1 })
      .lean(),

    MonitoringCheckResult.find({
      userId,
      checkedAt: { $gte: periodStart(period) },
    })
      .select("-expiresAt")
      .sort({ checkedAt: 1 })
      .lean(),
  ]);

  const totalChecks = checks.length;
  const successfulChecks = checks.filter(
    (check) => check.success
  ).length;

  const timings = checks
    .map((check) => check.responseTime)
    .filter((value): value is number =>
      typeof value === "number" &&
      Number.isFinite(value)
    );

  const uptime = totalChecks
    ? Number(
        ((successfulChecks / totalChecks) * 100).toFixed(2)
      )
    : null;

  const averageResponseTime = timings.length
    ? Math.round(
        timings.reduce((sum, value) => sum + value, 0) /
          timings.length
      )
    : null;

  const bucketSize =
    period === "7d" ? 21600000 : 3600000;

  const buckets = new Map<
    number,
    { total: number; success: number; sum: number; count: number }
  >();

  for (const check of checks) {
    const time =
      Math.floor(check.checkedAt.getTime() / bucketSize) *
      bucketSize;

    const bucket = buckets.get(time) ?? {
      total: 0,
      success: 0,
      sum: 0,
      count: 0,
    };

    bucket.total++;

    if (check.success) bucket.success++;

    if (typeof check.responseTime === "number") {
      bucket.sum += check.responseTime;
      bucket.count++;
    }

    buckets.set(time, bucket);
  }

  const trend = [...buckets.entries()].map(
    ([time, bucket]) => ({
      timestamp: new Date(time).toISOString(),
      uptime: Number(
        ((bucket.success / bucket.total) * 100).toFixed(2)
      ),
      responseTime: bucket.count
        ? Math.round(bucket.sum / bucket.count)
        : null,
    })
  );

  const recentFailures = checks
    .filter((check) => !check.success)
    .reverse()
    .slice(0, 10);

  const checksByEndpoint = new Map<
    string,
    typeof checks
  >();

  for (const check of checks) {
    const id = check.endpointId.toString();
    const existing = checksByEndpoint.get(id) ?? [];
    existing.push(check);
    checksByEndpoint.set(id, existing);
  }

  return {
    period,

    summary: {
      total: endpoints.length,
      up: endpoints.filter((e) => e.status === "up").length,
      down: endpoints.filter((e) => e.status === "down").length,
      pending: endpoints.filter((e) => e.status === "pending").length,
      uptime,
      averageResponseTime,
      totalChecks,
    },

    endpoints: endpoints.map((endpoint) => {
      const history = checksByEndpoint.get(
        endpoint._id.toString()
      ) ?? [];

      return {
        ...endpoint,
        isStale: isStale(endpoint),
        uptime: history.length
          ? Number(
              (
                history.filter((check) => check.success).length /
                history.length * 100
              ).toFixed(2)
            )
          : null,
        recentChecks: history.slice(-30).map((check) => ({
          success: check.success,
          checkedAt: check.checkedAt,
        })),
      };
    }),

    trend,
    recentFailures,
  };
}

export async function getHistory(
  userId: string,
  endpointId: string,
  period: Period,
  page: number
) {
  await getEndpoint(userId, endpointId);

  const filter = {
    userId,
    endpointId,
    checkedAt: { $gte: periodStart(period) },
  };

  const limit = 20;

  const [records, total] = await Promise.all([
    MonitoringCheckResult.find(filter)
      .sort({ checkedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-expiresAt")
      .lean(),

    MonitoringCheckResult.countDocuments(filter),
  ]);

  return {
    records,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
