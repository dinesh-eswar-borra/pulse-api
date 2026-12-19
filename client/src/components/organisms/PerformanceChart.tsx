import { useId } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface ChartPoint {
  timestamp: string;
  responseTime?: number | null;
  uptime?: number | null;
}

interface Props {
  data: ChartPoint[];
  metric: "responseTime" | "uptime";
  height?: number;
  gapAfterMs?: number;
}

export function PerformanceChart({
  data,
  metric,
  height = 220,
  gapAfterMs,
}: Props) {
  const gradientId = useId();
  const uptime = metric === "uptime";
  const color = uptime ? "var(--success)" : "var(--accent)";
  const unit = uptime ? "%" : " ms";

  const points = [...data]
    .map((point) => ({
      ...point,
      time: new Date(point.timestamp).getTime(),
    }))
    .filter((point) => Number.isFinite(point.time))
    .sort((a, b) => a.time - b.time);

  const chartData: (ChartPoint & { time: number })[] = [];

  for (const point of points) {
    const previous = chartData[chartData.length - 1];

    if (
      previous &&
      gapAfterMs &&
      point.time - previous.time > gapAfterMs
    ) {
      const missingTime = (previous.time + point.time) / 2;

      chartData.push({
        time: missingTime,
        timestamp: new Date(missingTime).toISOString(),
        responseTime: null,
        uptime: null,
      });
    }

    chartData.push(point);
  }

  const available = points.some(
    (point) => typeof point[metric] === "number"
  );

  if (!available) {
    return (
      <div
        style={{ height }}
        role="status"
        className="flex items-center justify-center text-sm text-muted"
      >
        {points.length && !uptime
          ? "No response time measurements available."
          : "No monitoring data for this period."}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={
        uptime
          ? "Observed availability over time"
          : "Measured response time over time"
      }
    >
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart
          data={chartData}
          margin={{ top: 15, right: 15, left: -15, bottom: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="var(--border)"
            strokeDasharray="3 5"
            vertical={false}
          />

          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(value: number) =>
              new Date(value).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            }
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            minTickGap={45}
          />

          <YAxis
            domain={uptime ? [0, 100] : [0, "auto"]}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />

          <Tooltip
            contentStyle={{
              background: "var(--surface-raised)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--text)",
              fontSize: 12,
            }}
            labelFormatter={(value) =>
              new Date(Number(value)).toLocaleString()
            }
            formatter={(value) => [
              `${value}${unit}`,
              uptime ? "Observed uptime" : "Response time",
            ]}
          />

          <Area
            type="linear"
            dataKey={metric}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            connectNulls={false}
            dot={{ r: 2, fill: color }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
