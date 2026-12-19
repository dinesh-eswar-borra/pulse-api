import { EndpointDetailsPage } from "./pages/EndpointDetailsPage";
import { DashboardPage } from "./pages/DashboardPage";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { LoaderCircle } from "lucide-react";

import { AuthProvider } from "./context/AuthProvider";
import { useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeProvider";
import { AuthPage } from "./pages/AuthPage";
import { DashboardLayout } from "./components/templates/DashboardLayout";

function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-accent" />
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/register" element={<AuthPage key="register" mode="register" />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="/endpoints" element={<DashboardPage endpointsOnly />} />
                <Route path="/endpoints/:id" element={<EndpointDetailsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
