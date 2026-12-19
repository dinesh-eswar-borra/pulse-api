import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import http from "node:http";
import https from "node:https";
import { lookup } from "node:dns/promises";
import { EventEmitter } from "node:events";

import { probeEndpoint } from "../src/services/monitorClient.js";
import { isPublicAddress } from "../src/utils/networkPolicy.js";
import {
  createEndpointSchema,
  updateEndpointSchema,
} from "../src/validators/endpointValidator.js";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(),
}));

const privateAddresses = [
  "127.0.0.1",
  "10.0.0.1",
  "172.16.0.1",
  "192.168.1.1",
  "169.254.169.254",
  "100.64.0.1",
  "0.0.0.0",
  "::1",
  "fc00::1",
  "fe80::1",
  "::ffff:127.0.0.1",
  "2001:db8::1",
];

const unsafeUrls = [
  "http://localhost/",
  "http://127.0.0.1/",
  "http://10.0.0.1/",
  "http://169.254.169.254/",
  "http://[::1]/",
  "http://[fc00::1]/",
  "http://[::ffff:127.0.0.1]/",
  "http://2130706433/",
  "http://example.local/",
];

beforeEach(() => {
  vi.resetAllMocks();

  // Prevent any real outbound HTTP traffic in these tests.
  vi.spyOn(http, "request").mockImplementation(() => {
    throw new Error("Unexpected real HTTP request");
  });

  vi.spyOn(https, "request").mockImplementation(() => {
    throw new Error("Unexpected real HTTPS request");
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Public network address policy", () => {
  it.each(privateAddresses)(
    "rejects non-public address %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(false);
    }
  );

  it.each(["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"])(
    "accepts public address %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    }
  );
});

describe("Endpoint URL validation", () => {
  it.each(unsafeUrls)("rejects unsafe URL %s", (url) => {
    expect(
      createEndpointSchema.safeParse({
        name: "Unsafe endpoint",
        url,
      }).success
    ).toBe(false);

    expect(
      updateEndpointSchema.safeParse({
        url,
        confirmUrlChange: true,
      }).success
    ).toBe(false);
  });

  it("accepts a public HTTPS URL", () => {
    expect(
      createEndpointSchema.safeParse({
        name: "Public endpoint",
        url: "https://example.com/",
      }).success
    ).toBe(true);
  });
});

describe("HTTP monitoring security", () => {
  it.each(unsafeUrls)("blocks probing %s", async (url) => {
    const result = await probeEndpoint(url);

    expect(result.success).toBe(false);
    expect(result.failureReason).toBe("unsafe_destination");
    expect(http.request).not.toHaveBeenCalled();
    expect(https.request).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });

  it("rejects DNS responses containing a private address", async () => {
    vi.mocked(lookup).mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "10.0.0.1", family: 4 },
    ] as never);

    const result = await probeEndpoint("https://example.com");

    expect(result.failureReason).toBe("unsafe_destination");
    expect(https.request).not.toHaveBeenCalled();
  });

  it("reports DNS failures", async () => {
    vi.mocked(lookup).mockRejectedValue(new Error("DNS failure"));

    const result = await probeEndpoint("https://example.com");

    expect(result.failureReason).toBe("dns_failure");
    expect(https.request).not.toHaveBeenCalled();
  });

  it("enforces the total timeout even if DNS never resolves", async () => {
    vi.useFakeTimers();

    vi.mocked(lookup).mockImplementation(
      () => new Promise(() => {})
    );

    const check = probeEndpoint("https://example.com");

    await vi.advanceTimersByTimeAsync(10000);

    const result = await check;

    expect(result.failureReason).toBe("timeout");
    expect(https.request).not.toHaveBeenCalled();
  });

  it.each([
    { code: 200, success: true },
    { code: 404, success: false },
    { code: 302, success: false },
  ])(
    "handles HTTP $code without following redirects",
    async ({ code, success }) => {
      vi.mocked(lookup).mockResolvedValue([
        { address: "93.184.216.34", family: 4 },
      ] as never);

      vi.mocked(https.request).mockImplementation(
        ((options: https.RequestOptions, callback: Function) => {
          const response = Object.assign(new EventEmitter(), {
            statusCode: code,
            headers: {
              location: "http://127.0.0.1/",
            },
            destroy: vi.fn(),
          });

          const request = Object.assign(new EventEmitter(), {
            end: () => {
              callback(response);
              response.emit("end");
            },
          });

          return request;
        }) as unknown as typeof https.request
      );

      const result = await probeEndpoint("https://example.com/");

      expect(result.success).toBe(success);
      expect(result.statusCode).toBe(code);
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(https.request).toHaveBeenCalledTimes(1);
      expect(http.request).not.toHaveBeenCalled();

      expect(https.request).toHaveBeenCalledWith(
        expect.objectContaining({
          hostname: "93.184.216.34",
          servername: "example.com",
          rejectUnauthorized: true,
          agent: false,
          headers: expect.objectContaining({
            Host: "example.com",
          }),
        }),
        expect.any(Function)
      );
    }
  );
});
