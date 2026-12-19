import { useCallback, useEffect, useState } from "react";
import {
  Activity, Radio, Timer, ShieldCheck, Plus, RefreshCw,
  Globe, Search, ChevronRight, Pencil, Trash2,
  CircleAlert, CheckCircle2, LoaderCircle,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "../components/atoms/Button";
import { StatusBadge } from "../components/atoms/StatusBadge";
import { MetricCard } from "../components/molecules/MetricCard";
import { AvailabilityBars } from "../components/molecules/AvailabilityBars";
import { PerformanceChart } from "../components/organisms/PerformanceChart";
import { EndpointDrawer } from "../components/organisms/EndpointDrawer";

import { analyticsApi, endpointApi } from "../services/endpoints";
import { getErrorMessage } from "../services/api";
import type { Dashboard, Endpoint, Period } from "../types";

export function DashboardPage({
  endpointsOnly = false,
}: {
  endpointsOnly?: boolean;
}) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [period, setPeriod] = useState<Period>("24h");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("name");
  const [checking, setChecking] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<{
    endpoint?: Endpoint;
  } | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const result = await analyticsApi.dashboard(
          period,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setData(result);
          setError("");
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          timer = setTimeout(() => void load(), 30000);
        }
      }
    }

    void load();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [period, revision]);

  async function check(endpoint: Endpoint) {
    setChecking(endpoint._id);
    setNotice("");
    setError("");

    try {
      await endpointApi.check(endpoint._id);
      setNotice("Health check completed.");
      refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setChecking(null);
    }
  }

  async function remove(endpoint: Endpoint) {
    if (!window.confirm(
      `Delete ${endpoint.name} and all its monitoring history?`
    )) return;

    try {
      await endpointApi.remove(endpoint._id);
      setNotice("Endpoint deleted.");
      refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const summary = data?.summary;

  const endpoints = [...(data?.endpoints ?? [])]
    .filter((endpoint) =>
      (filter === "all" || endpoint.status === filter) &&
      `${endpoint.name} ${endpoint.url}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sort === "latency") {
        return (a.lastResponseTime ?? Infinity) -
          (b.lastResponseTime ?? Infinity);
      }

      if (sort === "latest") {
        return (b.lastCheckedAt ?? "").localeCompare(
          a.lastCheckedAt ?? ""
        );
      }

      return a.name.localeCompare(b.name);
    });

  const latest = [...(data?.endpoints ?? [])]
    .filter((endpoint) => endpoint.lastCheckedAt)
    .sort((a, b) =>
      (b.lastCheckedAt ?? "").localeCompare(a.lastCheckedAt ?? "")
    )[0];

  const health = summary?.total
    ? Math.round(summary.up / summary.total * 100)
    : null;

  const upAngle = health === null
    ? 0
    : ((summary?.up ?? 0) / (summary?.total ?? 1)) * 360;

  const downAngle = upAngle +
    (summary?.total
      ? summary.down / summary.total * 360
      : 0);

  return (
    <div className="dashboard-view space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {endpointsOnly ? "Endpoints" : "Monitoring overview"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {endpointsOnly
              ? "Configure and manage your API monitors."
              : "Track availability, response times and API performance."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            title="Refresh monitoring data"
            aria-label="Refresh monitoring data"
            onClick={refresh}
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : undefined} />
          </Button>

          <Button onClick={() => setDrawer({})}>
            <Plus size={18} /> Add endpoint
          </Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="glass-panel flex items-center gap-3 p-4 text-danger">
          <CircleAlert size={18} />
          {error}
          <Button variant="ghost" onClick={refresh} className="ml-auto">
            Retry
          </Button>
        </div>
      )}

      {notice && (
        <div role="status" className="glass-panel flex items-center gap-2 p-3 text-success">
          <CheckCircle2 size={17} />
          {notice}
          <button
            onClick={() => setNotice("")}
            className="ml-auto text-muted"
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="glass-panel h-36 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {!endpointsOnly && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Monitored endpoints"
                  value={summary?.total ?? 0}
                  description={`${summary?.up ?? 0} operational`}
                  icon={<Radio size={18} />}
                />
                <MetricCard
                  label="Observed uptime"
                  value={summary?.uptime == null ? "No data" : `${summary.uptime.toFixed(2)}%`}
                  description="Successful completed checks"
                  icon={<ShieldCheck size={18} />}
                  color="var(--success)"
                />
                <MetricCard
                  label="Average latency"
                  value={summary?.averageResponseTime == null ? "No data" : `${summary.averageResponseTime} ms`}
                  description="Measured API response time"
                  icon={<Timer size={18} />}
                />
                <MetricCard
                  label="Total checks"
                  value={summary?.totalChecks ?? 0}
                  description="Completed observations"
                  icon={<Activity size={18} />}
                />
              </div>

              <div className="grid gap-4 xl:grid-cols-[2.2fr_1fr]">
                <section className="glass-panel p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">
                        Response time
                      </h2>
                      <p className="mt-1 text-xs text-muted">
                        Average latency in milliseconds
                      </p>
                    </div>

                    <div className="flex rounded-lg border border-line bg-canvas p-1">
                      {(["24h", "7d"] as Period[]).map((value) => (
                        <button
                          key={value}
                          onClick={() => setPeriod(value)}
                          aria-pressed={period === value}
                          className={`rounded-md px-3 py-1.5 text-xs ${
                            period === value
                              ? "bg-raised text-accent"
                              : "text-muted"
                          }`}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5">
                    <PerformanceChart
                      data={data?.trend ?? []}
                      gapAfterMs={(data?.period ?? period) === "7d" ? 21600000 : 3600000}
                      metric="responseTime"
                      height={235}
                    />
                  </div>
                </section>

                <section className="glass-panel p-5">
                  <h2 className="font-semibold">System health</h2>
                  <p className="mt-1 text-xs text-muted">
                    Current endpoint availability
                  </p>

                  <div className="flex justify-center py-6">
                    <div
                      className="flex h-40 w-40 items-center justify-center rounded-full p-2.5"
                      style={{
                        background: summary?.total
                          ? `conic-gradient(var(--success) 0deg ${upAngle}deg, var(--danger) ${upAngle}deg ${downAngle}deg, var(--warning) ${downAngle}deg 360deg)`
                          : "var(--border)",
                      }}
                      role="img"
                      aria-label={`${health ?? 0}% of endpoints operational`}
                    >
                      <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-surface">
                        <span className="text-3xl font-semibold">
                          {health === null ? "--" : `${health}%`}
                        </span>
                        <span className="text-xs text-muted">
                          Operational
                        </span>
                      </div>
                    </div>
                  </div>

                  {[
                    ["Operational", summary?.up ?? 0, "var(--success)"],
                    ["Down", summary?.down ?? 0, "var(--danger)"],
                    ["Pending", summary?.pending ?? 0, "var(--warning)"],
                  ].map(([label, count, color]) => (
                    <div
                      key={label}
                      className="flex items-center gap-2 border-t border-line py-2.5"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: String(color) }}
                      />
                      <span className="text-xs text-muted">{label}</span>
                      <span className="ml-auto font-mono">{count}</span>
                    </div>
                  ))}
                </section>
              </div>

              <section className="glass-panel p-5">
                <div className="flex justify-between">
                  <div>
                    <h2 className="font-semibold">Availability trend</h2>
                    <p className="mt-1 text-xs text-muted">
                      Observed successful checks over time
                    </p>
                  </div>
                  <span className="text-xs text-muted">{period}</span>
                </div>
                <PerformanceChart
                  data={data?.trend ?? []}
                      gapAfterMs={(data?.period ?? period) === "7d" ? 21600000 : 3600000}
                  metric="uptime"
                  height={150}
                />
              </section>
            </>
          )}

          <section className="glass-panel overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <h2 className="font-semibold">Endpoint monitoring</h2>
                <p className="mt-1 text-xs text-muted">
                  {endpoints.length} monitored endpoints
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={15} className="absolute left-3 top-3 text-muted" />
                  <input
                    className="dashboard-input max-w-48 pl-9!"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search endpoints"
                    aria-label="Search endpoints"
                  />
                </div>

                <select
                  className="dashboard-input w-auto!"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  aria-label="Filter endpoint status"
                >
                  <option value="all">All statuses</option>
                  <option value="up">Operational</option>
                  <option value="down">Down</option>
                  <option value="pending">Pending</option>
                </select>

                <select
                  className="dashboard-input w-auto!"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  aria-label="Sort endpoints"
                >
                  <option value="name">Name</option>
                  <option value="latency">Latency</option>
                  <option value="latest">Last checked</option>
                </select>
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="monitor-table">
                <thead>
                  <tr>
                    <th>ENDPOINT</th>
                    <th>STATUS</th>
                    <th>AVAILABILITY</th>
                    <th>HTTP</th>
                    <th>LATENCY</th>
                    <th>LAST CHECKED</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {endpoints.map((endpoint) => (
                    <tr key={endpoint._id}>
                      <td>
                        <Link
                          to={`/endpoints/${endpoint._id}`}
                          className="flex items-center gap-3 hover:text-accent"
                        >
                          <div className="rounded-lg bg-accent-soft p-2.5 text-accent">
                            <Globe size={18} />
                          </div>
                          <div className="min-w-36">
                            <Link
  to={`/endpoints/${endpoint._id}`}
  className="font-medium transition-colors hover:text-accent hover:underline"
>
  {endpoint.name}
</Link>
                            <div className="mt-1 max-w-44 truncate text-xs text-muted">
                              {endpoint.url}
                            </div>
                            <div className="mt-1 text-[10px] text-muted">
                              GET · {endpoint.intervalMinutes} min
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td>
                        <StatusBadge status={endpoint.status} />
                        {endpoint.isStale && (
                          <p className="mt-1 text-xs text-warning">Stale</p>
                        )}
                      </td>
                      <td>
                        <div className="min-w-24">
                          <AvailabilityBars checks={endpoint.recentChecks} />
                          <p className="mt-1 text-xs text-muted">
                            {endpoint.uptime == null
                              ? "No data"
                              : `${endpoint.uptime.toFixed(2)}%`}
                          </p>
                        </div>
                      </td>
                      <td className="font-mono text-xs">
                        {endpoint.lastStatusCode ?? "--"}
                      </td>
                      <td className="whitespace-nowrap font-mono text-xs">
                        {endpoint.lastResponseTime == null
                          ? "--"
                          : `${endpoint.lastResponseTime} ms`}
                      </td>
                      <td className="whitespace-nowrap text-xs text-muted">
                        {endpoint.lastCheckedAt
                          ? new Date(endpoint.lastCheckedAt).toLocaleString()
                          : "Not checked"}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            title="Run health check"
                            aria-label={`Check ${endpoint.name}`}
                            disabled={checking !== null}
                            onClick={() => void check(endpoint)}
                            className="rounded-md p-2 text-accent hover:bg-raised"
                          >
                            {checking === endpoint._id
                              ? <LoaderCircle size={16} className="animate-spin" />
                              : <RefreshCw size={16} />}
                          </button>
                          <button
                            title="Edit endpoint"
                            aria-label={`Edit ${endpoint.name}`}
                            onClick={() => setDrawer({ endpoint })}
                            className="rounded-md p-2 text-muted hover:bg-raised"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            title="Delete endpoint"
                            aria-label={`Delete ${endpoint.name}`}
                            onClick={() => void remove(endpoint)}
                            className="rounded-md p-2 text-danger hover:bg-raised"
                          >
                            <Trash2 size={16} />
                          </button>
                          <Link
                            to={`/endpoints/${endpoint._id}`}
                            aria-label={`View ${endpoint.name}`}
                            className="rounded-md p-2 text-muted hover:bg-raised"
                          >
                            <ChevronRight size={17} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {endpoints.length === 0 && (
              <div className="flex flex-col items-center gap-3 p-12 text-center">
                <Radio size={28} className="text-accent" />
                <p className="font-medium">No matching endpoints</p>
                <Button onClick={() => setDrawer({})}>
                  <Plus size={16} /> Add endpoint
                </Button>
              </div>
            )}
          </section>

          {!endpointsOnly && (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="glass-panel p-5">
                <h2 className="font-semibold">Recent failures</h2>

                {(data?.recentFailures.length ?? 0) === 0 ? (
                  <div className="flex items-center gap-3 py-8 text-sm text-muted">
                    <CheckCircle2 size={23} className="text-success" />
                    No failures recorded during this period.
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-line">
                    {data?.recentFailures.slice(0, 5).map((failure) => (
                      <div key={failure._id} className="flex gap-3 py-3">
                        <CircleAlert size={17} className="text-danger" />
                        <div>
                          <p className="text-sm">
                            {data.endpoints.find((endpoint) =>
                              endpoint._id === failure.endpointId
                            )?.name ?? "Endpoint"}
                          </p>
                          <p className="text-xs text-danger">
                            {failure.failureReason?.replaceAll("_", " ")}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {new Date(failure.checkedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="glass-panel p-5">
                <h2 className="font-semibold">Latest monitoring check</h2>

                {latest ? (
                  <div className="mt-5 flex items-center gap-4">
                    <div className="rounded-xl bg-accent-soft p-3 text-accent">
                      <Activity size={25} />
                    </div>
                    <div>
                      <Link
                        to={`/endpoints/${latest._id}`}
                        className="font-medium hover:text-accent"
                      >
                        {latest.name}
                      </Link>
                      <div className="mt-1">
                        <StatusBadge status={latest.status} />
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {latest.lastResponseTime ?? "--"} ms · HTTP {latest.lastStatusCode ?? "--"}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {new Date(latest.lastCheckedAt!).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="py-8 text-sm text-muted">
                    Waiting for the first completed check.
                  </p>
                )}
              </section>
            </div>
          )}

          <p className="text-right text-xs text-muted">
            Automatic refresh every 30 seconds
          </p>
        </>
      )}

      {drawer && (
        <EndpointDrawer
          endpoint={drawer.endpoint}
          onClose={() => setDrawer(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
