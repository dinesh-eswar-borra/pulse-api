import { useState } from "react";
import {
  LayoutDashboard,
  Radio,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Logo } from "../atoms/Logo";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { getErrorMessage } from "../../services/api";

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const navigation = [
    { to: "/", label: "Overview", icon: LayoutDashboard },
    { to: "/endpoints", label: "Endpoints", icon: Radio },
  ];

  return (
    <div className="min-h-screen bg-canvas">
      {mobileOpen && (
        <button className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface/80 backdrop-blur-xl transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-5">
          <Logo />
          <button onClick={() => setMobileOpen(false)}
            aria-label="Close menu" className="lg:hidden text-muted">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 pt-7 pb-3 font-mono text-[10px] tracking-widest text-muted">
          WORKSPACE
        </div>

        <nav className="space-y-1 px-3">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${
                  isActive
                    ? "bg-accent-soft text-accent font-medium"
                    : "text-muted hover:bg-raised hover:text-ink"
                }`
              }>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto p-3">
          <button onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-muted hover:bg-raised hover:text-ink">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            {theme === "dark" ? "Light theme" : "Dark theme"}
          </button>

          <button onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-muted hover:bg-raised hover:text-ink">
            <LogOut size={18} /> Sign out
          </button>

          {error && <p role="alert" className="p-2 text-xs text-danger">{error}</p>}

          <div className="mt-3 flex items-center gap-3 border-t border-line px-2 pt-4 pb-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent font-medium">
              {user?.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:ml-60">
        <header className="flex h-[64px] items-center justify-between border-b border-line px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <button className="lg:hidden text-muted"
              aria-label="Open menu" onClick={() => setMobileOpen(true)}>
              <Menu size={22} />
            </button>
            <span className="text-sm text-muted">Workspace</span>
            <span className="text-muted">/</span>
            <span className="font-medium">Monitoring</span>
          </div>

          <span className="hidden sm:inline font-mono text-[11px] tracking-widest text-muted">
            PULSEAPI / V1
          </span>
        </header>

        <main className="w-full px-4 py-5 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
