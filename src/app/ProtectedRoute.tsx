import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { authApi } from "../lib/resources";
import { useAuthStore } from "../store/auth-store";

export function ProtectedRoute() {
  const token = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const location = useLocation();

  const me = useQuery({
    queryKey: ["me", token],
    queryFn: authApi.me,
    enabled: Boolean(token),
    retry: false,
    staleTime: 0,
  });

  useEffect(() => {
    if (me.data) setUser(me.data);
  }, [me.data, setUser]);

  useEffect(() => {
    if (me.isError) clearSession();
  }, [clearSession, me.isError]);

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.isError) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.isPending || me.isFetching) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 text-sm font-semibold text-slate-500">
        Checking session...
      </div>
    );
  }
  if (!user && !me.data) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 text-sm font-semibold text-slate-500">
        Loading account...
      </div>
    );
  }
  return <Outlet />;
}
