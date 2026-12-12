import { Navigate, createBrowserRouter } from "react-router-dom";
import LoginPage from "../pages/LoginPage";
import SupervisorDashboardPage from "../pages/SupervisorDashboardPage";
import NotFoundPage from "../pages/NotFoundPage";
import ProtectedRoute from "./ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/supervisor" replace />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/officer/*",
    element: <Navigate to="/login?role=SUPERVISOR" replace />,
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
    path: "*",
    element: <NotFoundPage />,
    errorElement: <NotFoundPage />,
  },
]);
