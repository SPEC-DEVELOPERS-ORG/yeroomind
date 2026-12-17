import { Navigate, createBrowserRouter } from "react-router-dom";
import LoginPage from "../pages/LoginPage";
import SuperAdminPage from "../pages/SuperAdminPage";
import SupervisorDashboardPage from "../pages/SupervisorDashboardPage";
import RolePlaceholderPage from "../pages/RolePlaceholderPage";
import NotFoundPage from "../pages/NotFoundPage";
import ProtectedRoute from "./ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute role="SUPER_ADMIN">
        <SuperAdminPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/manager",
    element: (
      <ProtectedRoute role="OFFICE_MANAGER">
        <RolePlaceholderPage
          title="Office Manager Workspace"
          subtitle="Office Administration"
          description="Signed in as Office Manager. Staff management, dynamic service configuration (including Printed ID Pickup), and booth assignment will be enabled in Phase 3."
        />
      </ProtectedRoute>
    ),
  },
  {
    path: "/supervisor",
    element: (
      <ProtectedRoute role="SUPERVISOR">
        <SupervisorDashboardPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/officer",
    element: (
      <ProtectedRoute role="BOOTH_OFFICER">
        <RolePlaceholderPage
          title="Booth Officer Console"
          subtitle="Frontline Booth Operations"
          description="Signed in as Booth Officer. Booth selection, Call Next, 3-minute grace timer, Recall, and outcome actions will be enabled in Phase 5."
        />
      </ProtectedRoute>
    ),
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <NotFoundPage />,
  },
]);
