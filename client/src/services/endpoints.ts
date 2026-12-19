import { api } from "./api";
import type {
  ApiResponse,
  User,
  Endpoint,
  EndpointInput,
  Dashboard,
  CheckResult,
  History,
  Period,
} from "../types";

export const authApi = {
  async login(email: string, password: string) {
    const response = await api.post<ApiResponse<User>>(
      "/auth/login",
      { email, password }
    );
    return response.data.data;
  },

  async register(name: string, email: string, password: string) {
    const response = await api.post<ApiResponse<User>>(
      "/auth/register",
      { name, email, password }
    );
    return response.data.data;
  },

  async me() {
    const response = await api.get<ApiResponse<User>>("/auth/me");
    return response.data.data;
  },

  async logout() {
    await api.post("/auth/logout");
  },
};

export const endpointApi = {
  async list() {
    const response = await api.get<ApiResponse<Endpoint[]>>("/endpoints");
    return response.data.data;
  },

  async get(id: string, signal?: AbortSignal) {
    const response = await api.get<ApiResponse<Endpoint>>(`/endpoints/${id}`, { signal });
    return response.data.data;
  },

  async create(input: EndpointInput) {
    const response = await api.post<ApiResponse<Endpoint>>("/endpoints", input);
    return response.data.data;
  },

  async update(id: string, input: Partial<EndpointInput>) {
    const response = await api.patch<ApiResponse<Endpoint>>(
      `/endpoints/${id}`, input
    );
    return response.data.data;
  },

  async remove(id: string) {
    await api.delete(`/endpoints/${id}`);
  },

  async check(id: string) {
    const response = await api.post<ApiResponse<CheckResult>>(
      `/endpoints/${id}/check`,
      undefined,
      { timeout: 120000 }
    );
    return response.data.data;
  },
};

export const analyticsApi = {
  async dashboard(period: Period, signal?: AbortSignal) {
    const response = await api.get<ApiResponse<Dashboard>>(
      "/analytics/dashboard",
      { params: { period }, signal }
    );
    return response.data.data;
  },

  async history(id: string, period: Period, page = 1, signal?: AbortSignal) {
    const response = await api.get<ApiResponse<History>>(
      `/analytics/history/${id}`,
      { params: { period, page }, signal }
    );
    return response.data.data;
  },
};
