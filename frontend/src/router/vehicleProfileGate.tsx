import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { usePrimaryVehicle } from "@/services/hooks";
import { Feedback } from "@/components/ui/feedback";
export default function VehicleProfileGate() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const query = usePrimaryVehicle(user?.userId ?? "");
  if (query.isPending) return <Feedback title="Finding your vehicle" busy branded />;
  if (query.isError) return <><Feedback title="Couldn’t load your vehicle" onRetry={() => void query.refetch()} /><button className="text-action" onClick={() => void logout()}>Sign out</button></>;
  if (!query.data) return location.pathname === "/dashboard/vehicle-onboarding" ? <Outlet /> : <Navigate to="/dashboard/vehicle-onboarding" replace />;
  if (location.pathname === "/dashboard/vehicle-onboarding" && new URLSearchParams(location.search).get("add")!=="1") return <Navigate to="/dashboard/home" replace />;
  return <Outlet />;
}

