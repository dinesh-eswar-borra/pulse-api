import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { probeEndpoint } from "../src/services/monitorClient.js";
import type { ProbeResult } from "../src/services/monitorClient.js";
import {
  dispatchCheck,
  availableCapacity,
  pendingEndpointIds,
} from "../src/services/monitorService.js";

import { MonitoredEndpoint } from "../src/models/MonitoredEndpoint.js";
import { MonitoringCheckResult } from "../src/models/MonitoringCheckResult.js";

vi.mock("../src/services/monitorClient.js", () => ({
  probeEndpoint: vi.fn(),
}));

let replicaSet: MongoMemoryReplSet;

const userId = new mongoose.Types.ObjectId().toString();

const success: ProbeResult = {
  success: true,
  statusCode: 200,
  responseTime: 100,
  failureReason: null,
};

const failure: ProbeResult = {
  success: false,
  statusCode: 404,
  responseTime: 150,
  failureReason: "http_error",
};

function deferredProbe() {
  let resolve!: (result: ProbeResult) => void;

  const promise = new Promise<ProbeResult>((complete) => {
    resolve = complete;
  });

  return { promise, resolve };
}

async function createEndpoint() {
  const endpoint = await MonitoredEndpoint.create({
    userId,
    name: "Monitoring Test API",
    url: "https://example.com/",
    intervalMinutes: 5,
    description: "Isolated monitoring test",
    status: "pending",
    urlGeneration: 1,
    nextRunAt: new Date(),
  });

  return endpoint._id.toString();
}

async function waitUntilIdle() {
  await vi.waitFor(() => {
    expect(pendingEndpointIds()).toHaveLength(0);
  });
}

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });

  await mongoose.connect(
    replicaSet.getUri("pulseapi_monitoring_test")
  );

  await MonitoredEndpoint.init();
  await MonitoringCheckResult.init();
}, 300000);

beforeEach(async () => {
  vi.resetAllMocks();
  vi.mocked(probeEndpoint).mockResolvedValue(success);

  await MonitoringCheckResult.deleteMany({});
  await MonitoredEndpoint.deleteMany({});
});

afterEach(async () => {
  await waitUntilIdle();
});

afterAll(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
}, 30000);

describe("Monitoring engine persistence", () => {
  it("persists successful check results", async () => {
    const id = await createEndpoint();

    await dispatchCheck(id, userId, "scheduled");
    await waitUntilIdle();

    const endpoint = await MonitoredEndpoint.findById(id);

    expect(endpoint?.status).toBe("up");
    expect(endpoint?.lastStatusCode).toBe(200);
    expect(endpoint?.lastResponseTime).toBe(100);
    expect(endpoint?.checkLockToken).toBeNull();

    const record = await MonitoringCheckResult.findOne({
      endpointId: id,
    });

    expect(record?.success).toBe(true);
    expect(record?.trigger).toBe("scheduled");
  });

  it("persists failed check results", async () => {
    vi.mocked(probeEndpoint).mockResolvedValue(failure);

    const id = await createEndpoint();

    await dispatchCheck(id, userId, "scheduled");
    await waitUntilIdle();

    const endpoint = await MonitoredEndpoint.findById(id);

    expect(endpoint?.status).toBe("down");
    expect(endpoint?.lastStatusCode).toBe(404);
    expect(endpoint?.lastFailureReason).toBe("http_error");

    const record = await MonitoringCheckResult.findOne({
      endpointId: id,
    });

    expect(record?.success).toBe(false);
  });
});

describe("Concurrency and lifecycle protection", () => {
  it("prevents overlapping checks on the same endpoint", async () => {
    const id = await createEndpoint();
    const gate = deferredProbe();

    vi.mocked(probeEndpoint).mockReturnValue(gate.promise);

    const first = dispatchCheck(id, userId, "manual");

    try {
      await expect(
        dispatchCheck(id, userId, "manual")
      ).rejects.toMatchObject({
        code: "CHECK_IN_PROGRESS",
      });
    } finally {
      gate.resolve(success);
      await first;
    }
  });

  it("enforces the manual check cooldown", async () => {
    const id = await createEndpoint();

    await dispatchCheck(id, userId, "manual");
    await waitUntilIdle();

    await expect(
      dispatchCheck(id, userId, "manual")
    ).rejects.toMatchObject({
      code: "CHECK_COOLDOWN",
    });

    expect(probeEndpoint).toHaveBeenCalledTimes(1);
  });

  it("discards stale results after an endpoint URL changes", async () => {
    const id = await createEndpoint();
    const gate = deferredProbe();

    vi.mocked(probeEndpoint).mockReturnValue(gate.promise);

    const running = dispatchCheck(id, userId, "scheduled");

    const rejected = expect(running).rejects.toMatchObject({
      code: "CHECK_CANCELLED",
    });

    try {
      await vi.waitFor(() => {
        expect(probeEndpoint).toHaveBeenCalledTimes(1);
      });

      await MonitoredEndpoint.updateOne(
        { _id: id },
        {
          $inc: { urlGeneration: 1 },
          $set: {
            url: "https://example.org/",
            status: "pending",
            checkLockToken: null,
            checkLockUntil: null,
          },
        }
      );
    } finally {
      gate.resolve(success);
    }

    await rejected;
    await waitUntilIdle();

    expect(
      await MonitoringCheckResult.countDocuments({ endpointId: id })
    ).toBe(0);

    const endpoint = await MonitoredEndpoint.findById(id);
    expect(endpoint?.status).toBe("pending");
  });

  it("prevents orphaned checks after endpoint deletion", async () => {
    const id = await createEndpoint();
    const gate = deferredProbe();

    vi.mocked(probeEndpoint).mockReturnValue(gate.promise);

    const running = dispatchCheck(id, userId, "scheduled");

    const rejected = expect(running).rejects.toMatchObject({
      code: "CHECK_CANCELLED",
    });

    try {
      await vi.waitFor(() => {
        expect(probeEndpoint).toHaveBeenCalledTimes(1);
      });

      await MonitoredEndpoint.deleteOne({ _id: id });
    } finally {
      gate.resolve(success);
    }

    await rejected;
    await waitUntilIdle();

    expect(
      await MonitoringCheckResult.countDocuments({ endpointId: id })
    ).toBe(0);
  });

  it("enforces the global worker and queue capacity", async () => {
    const gate = deferredProbe();

    vi.mocked(probeEndpoint).mockReturnValue(gate.promise);

    const ids = await Promise.all(
      Array.from({ length: 31 }, () => createEndpoint())
    );

    const jobs = ids.slice(0, 30).map((id) =>
      dispatchCheck(id, userId, "scheduled")
    );

    const completed = Promise.allSettled(jobs);

    try {
      expect(availableCapacity()).toBe(0);

      await expect(
        dispatchCheck(ids[30]!, userId, "scheduled")
      ).rejects.toMatchObject({
        code: "SERVICE_BUSY",
      });

      await vi.waitFor(() => {
        expect(probeEndpoint).toHaveBeenCalledTimes(5);
      });
    } finally {
      gate.resolve(success);
      await completed;
    }

    const results = await completed;

    expect(
      results.every((result) => result.status === "fulfilled")
    ).toBe(true);

    await waitUntilIdle();

    expect(availableCapacity()).toBe(30);

    expect(
      await MonitoringCheckResult.countDocuments()
    ).toBe(30);
  }, 60000);
});
