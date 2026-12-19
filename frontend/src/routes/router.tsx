import { Navigate, createBrowserRouter } from "react-router-dom";
import OfficesPage from "../pages/OfficesPage";
import CenterPage from "../pages/CenterPage";
import JoinPage from "../pages/JoinPage";
import RequestTrackerPage from "../pages/RequestTrackerPage";
import TrackerPage from "../pages/TrackerPage";
import PublicDisplayPage from "../pages/PublicDisplayPage";
import NotFoundPage from "../pages/NotFoundPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <OfficesPage />,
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
    path: "/request/:requestId",
    element: <RequestTrackerPage />,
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
