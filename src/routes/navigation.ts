import {
  Activity,
  Archive,
  BarChart3,
  Boxes,
  ClipboardCheck,
  CreditCard,
  History,
  LayoutDashboard,
  PackageSearch,
  Settings,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react";
import type { Role } from "../types/domain";

export interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
  group: "Operate" | "Manage" | "Control";
}

export const allRoles: Role[] = ["admin", "manager", "cashier"];
export const managerRoles: Role[] = ["admin", "manager"];
export const adminRoles: Role[] = ["admin"];

export const navItems: NavItem[] = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: managerRoles, group: "Operate" },
  { path: "/pos", label: "POS", icon: ShoppingCart, roles: allRoles, group: "Operate" },
  { path: "/sales", label: "Sales", icon: History, roles: allRoles, group: "Operate" },
  { path: "/customers", label: "Customers", icon: Users, roles: allRoles, group: "Operate" },
  { path: "/services", label: "Services", icon: Sparkles, roles: managerRoles, group: "Manage" },
  { path: "/inventory", label: "Inventory", icon: Boxes, roles: managerRoles, group: "Manage" },
  { path: "/approvals", label: "Approvals", icon: ClipboardCheck, roles: managerRoles, group: "Manage" },
  { path: "/reports", label: "Reports", icon: BarChart3, roles: managerRoles, group: "Manage" },
  { path: "/activity", label: "Activity", icon: Activity, roles: managerRoles, group: "Control" },
  { path: "/settings", label: "Store Settings", icon: Settings, roles: adminRoles, group: "Control" },
  { path: "/backups", label: "Backups", icon: Archive, roles: adminRoles, group: "Control" },
  { path: "/users", label: "Users", icon: PackageSearch, roles: adminRoles, group: "Control" },
  { path: "/payments", label: "Payments", icon: CreditCard, roles: managerRoles, group: "Control" },
];
