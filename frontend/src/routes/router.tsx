import { Navigate, createBrowserRouter } from "react-router-dom";
import CenterPage from "../pages/CenterPage";
import JoinPage from "../pages/JoinPage";
import TrackerPage from "../pages/TrackerPage";
import PublicDisplayPage from "../pages/PublicDisplayPage";
import NotFoundPage from "../pages/NotFoundPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/c/JM-NID-01" replace />,
  },
  {
    path: "/c/:centerCode",
    element: <CenterPage />,
  },
  {
    path: "/c/:centerCode/services/:serviceId",
    element: <JoinPage />,
  },
  {
    path: "/ticket/:tokenId",
    element: <TrackerPage />,
  },
  {
    path: "/display",
    element: <Navigate to="/display/JM-NID-01" replace />,
  },
  {
    path: "/display/:centerCode",
    element: <PublicDisplayPage />,
  },
  {
    path: "*",
    element: <NotFoundPage />,
    errorElement: <NotFoundPage />,
  },
]);
