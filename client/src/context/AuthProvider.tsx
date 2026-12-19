import { useState, useEffect, type ReactNode } from "react";
import { AuthContext } from "./AuthContext";
import { authApi } from "../services/endpoints";
import type { User } from "../types";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    authApi.me()
      .then((currentUser) => {
        if (!cancelled) setUser(currentUser);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string) {
    setUser(await authApi.login(email, password));
  }

  async function register(
    name: string,
    email: string,
    password: string
  ) {
    setUser(await authApi.register(name, email, password));
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{
      user, loading, login, register, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
