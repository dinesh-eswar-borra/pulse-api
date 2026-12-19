import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  RefreshCw,
  Play,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Activity,
  Clock,
  ShieldCheck,
} from "lucide-react";

import { endpointApi, analyticsApi } from "../services/endpoints";
import { getErrorMessage } from "../services/api";
import { PerformanceChart } from "../components/organisms/PerformanceChart";
import { EndpointDrawer } from "../components/organisms/EndpointDrawer";
import type { Endpoint, History, Period } from "../types";

export function EndpointDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [endpoint, setEndpoint] = useState<Endpoint | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [uptime, setUptime] = useState<number | null>(null);
  const [period, setPeriod] = useState<Period>("24h");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  function refresh() {
    setRevision((previous) => previous + 1);
  }

  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    const controller = new AbortController();

    async function load() {
      try {
        const [details, results, dashboard] = await Promise.all([
          endpointApi.get(id!, controller.signal),
          analyticsApi.history(id!, period, page, controller.signal),
          analyticsApi.dashboard(period, controller.signal),
        ]);

        if (cancelled) return;

        setEndpoint(details);
        setHistory(results);
        setUptime(
          dashboard.endpoints.find((item) => item._id === id)?.uptime ?? null
        );
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, period, page, revision]);

  async function runCheck() {
    if (!id || busy) return;

    setBusy(true);
    setActionError("");

    try {
      await endpointApi.check(id);
      setPage(1);
      refresh();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeEndpoint() {
    if (!id || busy) return;

    if (!window.confirm("Delete this endpoint and its monitoring history?")) {
      return;
    }

    setBusy(true);
    setActionError("");

    try {
      await endpointApi.remove(id);
      navigate("/endpoints");
    } catch (err) {
      setActionError(getErrorMessage(err));
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div className="glass-panel p-8">
        <Link to="/endpoints" className="text-accent">
          Back to endpoints
        </Link>
        <p role="alert" className="mt-4 text-red-400">{error}</p>
        <button onClick={refresh} className="mt-4 text-accent">
          Try again
        </button>
      </div>
    );
  }

  if (!endpoint || !history) {
    return (
      <div role="status" className="glass-panel p-12 text-center text-muted">
        Loading endpoint details...
      </div>
    );
  }

  const records = history.records;

  const chartData = [...records]
    .sort(
      (a, b) =>
        new Date(a.checkedAt).getTime() -
        new Date(b.checkedAt).getTime()
    )
    .map((record) => ({
      timestamp: record.checkedAt,
      responseTime: record.responseTime,
      uptime: record.success ? 100 : 0,
    }));

  const statusLabel =
    endpoint.status === "up"
      ? "Operational"
      : endpoint.status === "down"
        ? "Down"
        : "Pending";

  const statusColor =
    endpoint.status === "up"
      ? "#34d399"
      : endpoint.status === "down"
        ? "#f87171"
        : "#fbbf24";

  const pagination = history.pagination;

  const metrics = [
    {
      label: "Observed uptime",
      value: uptime === null ? "No Data" : `${uptime.toFixed(2)}%`,
      icon: ShieldCheck,
    },
    {
      label: "Latest response time",
      value:
        endpoint.lastResponseTime == null
          ? "No Data"
          : `${endpoint.lastResponseTime} ms`,
      icon: Clock,
    },
    {
      label: "HTTP status",
      value: endpoint.lastStatusCode ?? "No Data",
      icon: Activity,
    },
    {
      label: "Completed checks",
      value: pagination.total,
      icon: Activity,
    },
  ];

  return (
    <div className="dashboard-view space-y-5">
      <Link
        to="/endpoints"
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-accent"
      >
        <ArrowLeft size={16} />
        All endpoints
      </Link>

      <section className="glass-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold">{endpoint.name}</h1>
              <span style={{ color: statusColor }} className="text-sm">
                ● {statusLabel}
              </span>
            </div>

            <p className="break-all font-mono text-sm text-muted">
              GET {endpoint.url}
            </p>

            {endpoint.description && (
              <p className="mt-2 text-sm text-muted">
                {endpoint.description}
              </p>
            )}

            <p className="mt-4 text-xs text-muted">
              Checked every {endpoint.intervalMinutes} minute(s)
              {" · "}
              Last check:{" "}
              {endpoint.lastCheckedAt
                ? new Date(endpoint.lastCheckedAt).toLocaleString()
                : "Not checked yet"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={refresh}
              aria-label="Refresh endpoint"
              className="glass-panel p-3 hover:text-accent"
            >
              <RefreshCw size={16} />
            </button>

            <button
              onClick={() => setEditing(true)}
              className="glass-panel flex items-center gap-2 px-4 py-2 text-sm"
            >
              <Pencil size={15} /> Edit
            </button>

            <button
              disabled={busy}
              onClick={runCheck}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
            >
              <Play size={15} />
              {busy ? "Please wait..." : "Check now"}
            </button>
          </div>
        </div>

        {actionError && (
          <p role="alert" className="mt-4 text-sm text-red-400">
            {actionError}
          </p>
        )}

        {endpoint.lastFailureReason && (
          <p className="mt-4 text-sm text-red-400">
            Latest failure: {endpoint.lastFailureReason}
          </p>
        )}
      </section>

      <div className="flex items-center justify-end gap-2">
        {(["24h", "7d"] as const).map((value) => (
          <button
            key={value}
            aria-pressed={period === value}
            onClick={() => {
              setPeriod(value);
              setPage(1);
            }}
            className={`glass-panel px-4 py-2 text-sm ${
              period === value ? "text-accent" : "text-muted"
            }`}
          >
            {value === "24h" ? "Last 24 hours" : "Last 7 days"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="glass-panel p-5">
            <div className="flex justify-between text-sm text-muted">
              {label}
              <Icon size={17} className="text-accent" />
            </div>
            <div className="metric-value mt-4">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="glass-panel p-5">
          <h2 className="font-semibold">Response time</h2>
          <p className="mb-4 text-xs text-muted">
            Monitoring records on the current page
          </p>
          <PerformanceChart
            data={chartData}
            gapAfterMs={endpoint.intervalMinutes * 60000 + 30000}
            metric="responseTime"
            height={280}
          />
        </section>

        <section className="glass-panel p-5">
          <h2 className="font-semibold">Availability</h2>
          <p className="mb-4 text-xs text-muted">
            Successful and failed checks on the current page
          </p>
          <PerformanceChart
            data={chartData}
            gapAfterMs={endpoint.intervalMinutes * 60000 + 30000}
            metric="uptime"
            height={280}
          />
        </section>
      </div>

      <section className="glass-panel p-5">
        <div className="mb-5">
          <h2 className="font-semibold">Check history</h2>
          <p className="mt-1 text-xs text-muted">
            {pagination.total} completed checks in the selected period
          </p>
        </div>

        {records.length === 0 ? (
          <p className="py-10 text-center text-muted">
            No monitoring data available for this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="monitor-table text-sm">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Result</th>
                  <th>HTTP status</th>
                  <th>Latency</th>
                  <th>Trigger</th>
                  <th>Failure reason</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => (
                  <tr key={record._id}>
                    <td className="whitespace-nowrap">
                      {new Date(record.checkedAt).toLocaleString()}
                    </td>
                    <td>
                      <span
                        style={{
                          color: record.success ? "#34d399" : "#f87171",
                        }}
                      >
                        {record.success ? "Successful" : "Failed"}
                      </span>
                    </td>
                    <td className="font-mono">
                      {record.statusCode ?? "—"}
                    </td>
                    <td className="font-mono">
                      {record.responseTime == null
                        ? "—"
                        : `${record.responseTime} ms`}
                    </td>
                    <td className="capitalize">{record.trigger}</td>
                    <td className="text-muted">
                      {record.failureReason ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[var(--glass-border)] pt-4">
          <span className="text-xs text-muted">
            Page {pagination.page} of {Math.max(1, pagination.totalPages)}
          </span>

          <div className="flex gap-2">
            <button
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage((previous) => previous - 1)}
              className="glass-panel p-2 disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              aria-label="Next page"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((previous) => previous + 1)}
              className="glass-panel p-2 disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <section className="glass-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-sm font-semibold text-red-400">
            Delete endpoint
          </h2>
          <p className="mt-1 text-xs text-muted">
            Permanently remove this endpoint and its monitoring history.
          </p>
        </div>

        <button
          onClick={removeEndpoint}
          disabled={busy}
          className="flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
        >
          <Trash2 size={16} />
          Delete endpoint
        </button>
      </section>

      {editing && (
        <EndpointDrawer
          endpoint={endpoint}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setPage(1);
            refresh();
          }}
        />
      )}
    </div>
  );
}
