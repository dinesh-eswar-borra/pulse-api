import http from "node:http";
import https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPublicAddress, isAllowedHostname } from "../utils/networkPolicy.js";

export interface ProbeResult {
  success: boolean;
  statusCode: number | null;
  responseTime: number | null;
  failureReason: string | null;
}

function failed(reason: string): ProbeResult {
  return {
    success: false,
    statusCode: null,
    responseTime: null,
    failureReason: reason,
  };
}

export async function probeEndpoint(
  target: string
): Promise<ProbeResult> {
  const started = performance.now();
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;

  const operation = async (): Promise<ProbeResult> => {
    let url: URL;

    try {
      url = new URL(target);
    } catch {
      return failed("invalid_url");
    }

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      (
        url.port &&
        url.port !== (url.protocol === "https:" ? "443" : "80")
      )
    ) {
      return failed("invalid_url");
    }

    const hostname = url.hostname.replace(/^\[|\]$/g, "");

    if (!isAllowedHostname(hostname)) {
      return failed("unsafe_destination");
    }

    let addresses: { address: string; family: number }[];

    try {
      addresses = isIP(hostname)
        ? [{ address: hostname, family: isIP(hostname) }]
        : await lookup(hostname, { all: true });
    } catch {
      return failed("dns_failure");
    }

    if (
      addresses.length === 0 ||
      addresses.some((item) => !isPublicAddress(item.address))
    ) {
      return failed("unsafe_destination");
    }

    const destination = addresses[0];

    if (!destination || controller.signal.aborted) {
      return failed("timeout");
    }

    return new Promise<ProbeResult>((resolve) => {
      const secure = url.protocol === "https:";
      const transport = secure ? https : http;

      let settled = false;

      function finish(result: ProbeResult) {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      }

      const request = transport.request(
        {
          hostname: destination.address,
          family: destination.family,
          port: secure ? 443 : 80,
          method: "GET",
          path: url.pathname + url.search,
          agent: false,
          signal: controller.signal,
          rejectUnauthorized: true,
          ...(secure && !isIP(hostname)
            ? { servername: hostname }
            : {}),
          headers: {
            Host: url.host,
            "User-Agent": "PulseAPI/1.0",
            Accept: "*/*",
            "Accept-Encoding": "identity",
          },
        },
        (response) => {
          const statusCode = response.statusCode ?? 0;
          const success = statusCode >= 200 && statusCode < 300;
          const responseTime = Math.round(
            performance.now() - started
          );

          let bytes = 0;

          const result: ProbeResult = {
            success,
            statusCode,
            responseTime,
            failureReason: success ? null : "http_error",
          };

          response.on("data", (chunk: Buffer) => {
            bytes += chunk.length;

            if (bytes >= 65536) {
              finish(result);
              response.destroy();
            }
          });

          response.on("end", () => finish(result));

          response.on("error", () => {
            finish(failed("connection_failed"));
          });
        }
      );

      request.on("error", () => {
        finish(
          failed(
            controller.signal.aborted
              ? "timeout"
              : "connection_failed"
          )
        );
      });

      request.end();
    });
  };

  try {
    return await Promise.race([
      operation(),
      new Promise<ProbeResult>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve(failed("timeout"));
        }, 10000);
      }),
    ]);
  } catch {
    return failed("connection_failed");
  } finally {
    if (timer) clearTimeout(timer);
  }
}
