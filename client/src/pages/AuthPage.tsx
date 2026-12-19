import { useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  Activity,
  ShieldCheck,
  Radio,
  Eye,
  EyeOff,
  Moon,
  Sun,
  CircleAlert,
} from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Logo } from "../components/atoms/Logo";
import { Button } from "../components/atoms/Button";
import { getErrorMessage } from "../services/api";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user, login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (isRegister) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas px-3.5 py-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none";

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex flex-col justify-between p-12">
        <Logo />

        <div className="absolute inset-0 pointer-events-none opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />

        <div className="relative max-w-lg">
          <div className="mb-7 inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-accent">
            <Radio size={14} /> API observability workspace
          </div>

          <h1 className="text-5xl xl:text-6xl font-semibold tracking-[-0.055em] leading-[1.08]">
            Know your APIs.
            <br />
            <span className="text-accent">Before they fail.</span>
          </h1>

          <p className="mt-6 max-w-md leading-7 text-muted text-base">
            Monitor availability, track response times, and understand
            the reliability of your APIs from one focused workspace.
          </p>

          <div className="my-10 rounded-xl border border-line bg-canvas p-6">
            <div className="flex justify-between font-mono text-xs text-muted">
              <span>MONITORING / SIGNAL</span>
              <Activity size={16} className="text-accent" />
            </div>

            <svg viewBox="0 0 400 110" className="mt-4 w-full">
              {[25, 50, 75, 100].map((y) => (
                <line key={y} x1="0" y1={y} x2="400" y2={y}
                  stroke="var(--border)" strokeDasharray="4 5" />
              ))}
              <path
                d="M0 75 H60 L78 55 L94 75 H145 L164 25 L185 95 L202 58 L222 75 H280 L300 48 L318 75 H400"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>

            <p className="mt-2 font-mono text-[10px] text-muted">
              ILLUSTRATIVE SIGNAL / LIVE DATA AVAILABLE IN WORKSPACE
            </p>
          </div>

          <div className="flex gap-6 text-xs text-muted">
            <span className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-accent" /> Private workspace
            </span>
            <span className="flex items-center gap-2">
              <Activity size={15} className="text-accent" /> Automated checks
            </span>
          </div>
        </div>

        <div className="relative font-mono text-xs text-muted">
          PULSEAPI / MONITORING & PERFORMANCE
        </div>
      </section>

      <section className="relative flex min-h-screen items-center justify-center px-6 py-20">
        <button
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="absolute right-6 top-6 rounded-lg border border-line p-2.5 text-muted hover:text-ink"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="glass-panel w-full max-w-md p-8 sm:p-10">
          <div className="mb-10 lg:hidden"><Logo /></div>

          <p className="mb-3 font-mono text-xs text-accent">
            {isRegister ? "01 / GET STARTED" : "01 / AUTHENTICATION"}
          </p>

          <h2 className="text-3xl font-semibold tracking-tight">
            {isRegister ? "Create your workspace" : "Welcome back"}
          </h2>

          <p className="mt-3 text-muted">
            {isRegister
              ? "Start monitoring your APIs today."
              : "Sign in to your monitoring workspace."}
          </p>

          {error && (
            <div role="alert" className="mt-6 flex gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              <CircleAlert size={17} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={submit} className="mt-8 space-y-5">
            {isRegister && (
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Full name</span>
                <input className={inputClass} required minLength={2}
                  autoComplete="name" value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name" />
              </label>
            )}

            <label className="block">
              <span className="mb-2 block text-sm font-medium">Email address</span>
              <input className={inputClass} type="email" required
                autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">Password</span>
              <div className="relative">
                <input className={`${inputClass} pr-12`}
                  type={visible ? "text" : "password"}
                  required minLength={8}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password" />

                <button type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                  className="absolute right-3 top-3.5 text-muted">
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              {isRegister && (
                <span className="mt-2 block text-xs text-muted">
                  Use at least 8 characters.
                </span>
              )}
            </label>

            <Button type="submit" loading={busy} className="w-full py-3">
              {isRegister ? "Create account" : "Sign in"}
              <ArrowRight size={16} />
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-muted">
            {isRegister ? "Already have an account?" : "New to PulseAPI?"}{" "}
            <Link to={isRegister ? "/login" : "/register"}
              className="font-medium text-accent hover:underline">
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>

          <div className="mt-12 flex justify-center items-center gap-2 border-t border-line pt-6 text-xs text-muted">
            <ShieldCheck size={14} /> Secure, private authentication
          </div>
        </div>
      </section>
    </main>
  );
}
