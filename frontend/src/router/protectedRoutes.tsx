import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Feedback } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
export default function ProtectedRoute({ requiredRoles = [] }: { requiredRoles?: string[] }) {
  const location = useLocation();
  const { user, loading, error, retry, logout, hasRole } = useAuth();
  if (loading) return <Feedback title="Opening EV-LITE" busy branded />;
  if (error) return <Feedback title="Couldn’t restore your session" onRetry={retry}>
    <span>The server could not verify your session. Retry, or sign in again.</span>{" "}
    <Button variant="outline" onClick={() => { void logout(); }}>Return to sign in</Button>
  </Feedback>;
  if (!user) return <Navigate to="/auth/sign-in" state={{ from: location }} replace />;
  if (!hasRole(requiredRoles)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
