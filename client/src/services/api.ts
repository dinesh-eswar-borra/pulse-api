import axios from "axios";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 30000,
});

function readCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(name + "="))
    ?.slice(name.length + 1);
}

api.interceptors.request.use((config) => {
  const token = readCookie("pulseapi_csrf");

  if (token) {
    config.headers.set("X-CSRF-Token", token);
  }

  return config;
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ??
      "Unable to connect to PulseAPI. Please try again.";
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong.";
}
