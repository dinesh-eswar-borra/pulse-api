export interface User {
  id: string;
  name: string;
  email: string;
}

export type EndpointStatus = "up" | "down" | "pending";
export type Period = "24h" | "7d";

export interface Endpoint {
  _id: string;
  name: string;
  url: string;
  description: string;
  intervalMinutes: 1 | 5 | 15;
  status: EndpointStatus;
  lastCheckedAt: string | null;
  lastResponseTime: number | null;
  lastStatusCode: number | null;
  lastFailureReason: string | null;
  nextRunAt: string;
  isStale?: boolean;
  uptime?: number | null;
  recentChecks?: {
    success: boolean;
    checkedAt: string;
  }[];
}

export interface EndpointInput {
  name: string;
  url: string;
  description: string;
  intervalMinutes: 1 | 5 | 15;
  confirmUrlChange?: boolean;
}

export interface CheckResult {
  _id: string;
  endpointId: string;
  success: boolean;
  statusCode: number | null;
  responseTime: number | null;
  failureReason: string | null;
  trigger: "initial" | "scheduled" | "manual";
  checkedAt: string;
}

export interface Dashboard {
  period: Period;
  summary: {
    total: number;
    up: number;
    down: number;
    pending: number;
    uptime: number | null;
    averageResponseTime: number | null;
    totalChecks: number;
  };
  endpoints: Endpoint[];
  trend: {
    timestamp: string;
    uptime: number;
    responseTime: number | null;
  }[];
  recentFailures: CheckResult[];
}

export interface History {
  records: CheckResult[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}
