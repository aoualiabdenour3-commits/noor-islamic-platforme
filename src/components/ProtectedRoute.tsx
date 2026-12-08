import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../contexts/AuthContext";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { configured, loading, user } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading-panel"><div className="spinner" /></div>;
  if (!configured) return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
