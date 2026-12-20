import { Navigate, createBrowserRouter } from "react-router-dom";

import ProtectedRoute from "@/router/protectedRoutes";
import { UserRole } from "@/utils/roles";
import AdminLayout from "../layouts/AdminLayout";
import BlankLayout from "../layouts/BlankLayout";
import DashboardLayout from "../layouts/DashboardLayout";

// Public pages
import SigninPage from "@/pages/auth/signIn";
import UnauthorizedPage from "@/pages/unauthorizedPage";

// Admin pages
import ApproveOnboardPage from "@/pages/admin/approveOnboard";
import DashboardPage from "@/pages/admin/dashboardPage";

// EV Charging pages
import VehicleDestination from "@/pages/dashboard/vehicleDestination";
import AccountPage from "@/pages/dashboard/accountPage";

import AiCarRecognitionPage from "@/pages/dashboard/aiCarRecognitionPage";
import ChargingStationsPage from "@/pages/dashboard/chargingStationsPage";
import ActivityPage from "@/pages/dashboard/activityPage";
import ChargingJourneyPage from "@/pages/dashboard/chargingJourneyPage";

import VehicleOnboardingPage from "@/pages/dashboard/vehicleOnboardingPage";
import NavigationPage from "@/pages/dashboard/navigationPage";
import VehicleProfileGate from "@/router/vehicleProfileGate";
import NotFoundPage from "@/pages/errors/NotFoundPage";
import ServerErrorPage from "@/pages/errors/ServerErrorPage";

export const router = createBrowserRouter([
  // Blank layout (public)
  {
    element: <BlankLayout />,
    children: [
      { path: "/", element: <Navigate to="/auth/sign-in" replace /> },
      { path: "/auth/sign-in", element: <SigninPage /> },
      { path: "/unauthorized", element: <UnauthorizedPage /> },
      { path: "/500", element: <ServerErrorPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },

  // Admin layout with protection
  {
    element: <ProtectedRoute requiredRoles={[UserRole.ADMIN]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: "/admin", element: <DashboardPage /> },
          { path: "/admin/approve-onboard", element: <ApproveOnboardPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },

  // Dashboard layout with protection
  {
    element: <ProtectedRoute requiredRoles={[UserRole.USER]} />,
    children: [
      {
        element: <VehicleProfileGate />,
        children: [
          {
            path: "/dashboard/vehicle-onboarding",
            element: <VehicleOnboardingPage />,
          },
          {
            element: <DashboardLayout />,
            children: [
              {
                path: "/dashboard",
                element: <Navigate to="/dashboard/home" replace />,
              },
              { path: "/dashboard/home", element: <ChargingStationsPage /> },
              { path: "/dashboard/overview", element: <Navigate to="/dashboard/home" replace /> },
              { path: "/dashboard/vehicle", element: <VehicleDestination /> },
              { path: "/dashboard/account", element: <AccountPage /> },
              { path: "/dashboard/my-vehicle", element: <Navigate to="/dashboard/vehicle" replace /> },
              // EV Charging Features
              {
                path: "/dashboard/vehicle/recognition",
                element: <AiCarRecognitionPage />,
              },
              {
                path: "/dashboard/charging-stations",
                element: <Navigate to="/dashboard/home" replace />,
              },
              { path: "/dashboard/navigation", element: <NavigationPage /> },
              { path: "/dashboard/smart-advisor", element: <Navigate to="/dashboard/home" replace /> },
              { path: "/dashboard/activity", element: <ActivityPage /> },
              { path: "/dashboard/charging", element: <ChargingJourneyPage /> },
              { path: "/dashboard/my-charging", element: <Navigate to="/dashboard/activity" replace /> },
              { path: "/dashboard/ai-car-recognition", element: <Navigate to="/dashboard/vehicle/recognition" replace /> },
              { path: "/dashboard/admin", element: <Navigate to="/admin" replace /> },
              { path: "*", element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]);

export default router;
