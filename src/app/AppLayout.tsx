import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronsLeft, LogOut, Menu, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { authApi } from "../lib/resources";
import { cn, initials } from "../lib/utils";
import { navItems } from "../routes/navigation";
import { useAuthStore } from "../store/auth-store";
import { Button } from "../components/ui/button";

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navigate = useNavigate();
  const location = useLocation();

  const visibleItems = useMemo(() => navItems.filter((item) => user && item.roles.includes(user.role)), [user]);
  const groups = ["Operate", "Manage", "Control"] as const;

  async function logout() {
    try {
      await authApi.logout(refreshToken);
      toast.success("Signed out");
    } catch {
      toast.message("Signed out locally");
    } finally {
      clearSession();
      queryClient.clear();
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200 bg-white transition-all lg:block",
          collapsed ? "w-20" : "w-72",
        )}
      >
        <SidebarContent collapsed={collapsed} groups={groups} items={visibleItems} onNavigate={() => setMobileOpen(false)} />
        <button className="absolute -right-4 top-7 grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm" onClick={() => setCollapsed((value) => !value)}>
          <ChevronsLeft className={cn("h-4 w-4 transition", collapsed && "rotate-180")} />
        </button>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/30" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
          <aside className="relative h-full w-80 bg-white">
            <SidebarContent collapsed={false} groups={groups} items={visibleItems} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className={cn("transition-all", collapsed ? "lg:pl-20" : "lg:pl-72")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="relative hidden flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="h-10 w-full max-w-md rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-cyan-500" placeholder="Search receipts, customers, services" />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right text-sm sm:block">
              <p className="font-medium text-slate-800">{format(new Date(), "EEE, MMM d")}</p>
              <p className="text-xs text-slate-500">{format(new Date(), "h:mm a")}</p>
            </div>
            <Button variant="ghost" size="icon" title="Notifications">
              <Bell className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
              <div className="grid h-8 w-8 place-items-center rounded-md bg-slate-950 text-xs font-bold text-white">{initials(user?.username ?? "U")}</div>
              <div className="hidden md:block">
                <p className="text-sm font-semibold leading-none">{user?.first_name || user?.username}</p>
                <p className="mt-1 text-xs capitalize text-slate-500">{user?.role}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={logout} title="Logout">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </header>
        <main className="p-4 lg:p-6">
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function SidebarContent({
  collapsed,
  groups,
  items,
  onNavigate,
}: {
  collapsed: boolean;
  groups: readonly string[];
  items: typeof navItems;
  onNavigate: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <Link to="/pos" className={cn("flex h-16 items-center gap-3 border-b border-slate-100 px-5", collapsed && "justify-center px-2")}>
        <div className="grid h-10 w-10 place-items-center rounded-md bg-slate-950 text-white">PS</div>
        {!collapsed ? (
          <div>
            <p className="font-bold text-slate-950">PrintShop POS</p>
            <p className="text-xs text-slate-500">LAN sales console</p>
          </div>
        ) : null}
      </Link>
      <nav className="flex-1 space-y-5 overflow-y-auto p-4">
        {groups.map((group) => {
          const groupItems = items.filter((item) => item.group === group);
          if (!groupItems.length) return null;
          return (
            <div key={group}>
              {!collapsed ? <p className="mb-2 px-2 text-xs font-semibold uppercase text-slate-400">{group}</p> : null}
              <div className="space-y-1">
                {groupItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "relative flex h-11 items-center gap-3 overflow-hidden rounded-md px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950",
                        isActive && "bg-slate-950/90 !text-white shadow-sm ring-1 ring-slate-900/10 hover:bg-slate-950/85 hover:!text-white",
                        collapsed && "justify-center px-0",
                      )
                    }
                    style={({ isActive }) => (isActive ? { color: "#ffffff" } : undefined)}
                    title={item.label}
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn("h-5 w-5 shrink-0", isActive && "!text-white")} />
                        {!collapsed ? <span className={cn("truncate", isActive && "!text-white")}>{item.label}</span> : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
