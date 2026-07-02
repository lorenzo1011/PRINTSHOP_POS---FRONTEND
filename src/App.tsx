import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./app/ErrorBoundary";
import { AppLayout } from "./app/AppLayout";
import { ProtectedRoute } from "./app/ProtectedRoute";
import { RoleGuard } from "./components/shared/RoleGuard";
import { LoginPage } from "./features/auth/LoginPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { PosPage } from "./features/pos/PosPage";
import { ActivityLogsPage } from "./features/management/ActivityLogsPage";
import { ApprovalsPage } from "./features/management/ApprovalsPage";
import { BackupsPage } from "./features/management/BackupsPage";
import { CustomersPage } from "./features/management/CustomersPage";
import { InventoryPage } from "./features/management/InventoryPage";
import { SalesHistoryPage } from "./features/management/SalesHistoryPage";
import { ServicesPage } from "./features/management/ServicesPage";
import { PaymentsPage, UsersPage } from "./features/management/SimpleAdminPages";
import { SettingsPage } from "./features/management/SettingsPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { adminRoles, managerRoles } from "./routes/navigation";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/pos" replace /> },
          {
            path: "/dashboard",
            element: (
              <RoleGuard roles={managerRoles}>
                <DashboardPage />
              </RoleGuard>
            ),
          },
          { path: "/pos", element: <PosPage /> },
          { path: "/sales", element: <SalesHistoryPage /> },
          { path: "/customers", element: <CustomersPage /> },
          {
            path: "/services",
            element: (
              <RoleGuard roles={managerRoles}>
                <ServicesPage />
              </RoleGuard>
            ),
          },
          {
            path: "/inventory",
            element: (
              <RoleGuard roles={managerRoles}>
                <InventoryPage />
              </RoleGuard>
            ),
          },
          {
            path: "/approvals",
            element: (
              <RoleGuard roles={managerRoles}>
                <ApprovalsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/reports",
            element: (
              <RoleGuard roles={managerRoles}>
                <ReportsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/activity",
            element: (
              <RoleGuard roles={managerRoles}>
                <ActivityLogsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/payments",
            element: (
              <RoleGuard roles={managerRoles}>
                <PaymentsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/settings",
            element: (
              <RoleGuard roles={adminRoles}>
                <SettingsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/backups",
            element: (
              <RoleGuard roles={adminRoles}>
                <BackupsPage />
              </RoleGuard>
            ),
          },
          {
            path: "/users",
            element: (
              <RoleGuard roles={adminRoles}>
                <UsersPage />
              </RoleGuard>
            ),
          },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/pos" replace /> },
]);

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster richColors position="top-right" />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
