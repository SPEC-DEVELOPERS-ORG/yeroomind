import { Navigate, createBrowserRouter } from "react-router-dom";
import LoginPage from "../pages/LoginPage";
import OfficeManagerPage from "../pages/OfficeManagerPage";
import OfficerConsolePage from "../pages/OfficerConsolePage";
import SuperAdminPage from "../pages/SuperAdminPage";
import SupervisorDashboardPage from "../pages/SupervisorDashboardPage";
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
        <OfficeManagerPage />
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
        <OfficerConsolePage />
      </ProtectedRoute>
    ),
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <NotFoundPage />,
  },
]);
