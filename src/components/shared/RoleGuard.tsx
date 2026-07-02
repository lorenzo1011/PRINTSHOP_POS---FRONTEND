import { Navigate } from "react-router-dom";
import { useAuthStore } from "../../store/auth-store";
import type { Role } from "../../types/domain";

export function RoleGuard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/pos" replace />;
  return children;
}
