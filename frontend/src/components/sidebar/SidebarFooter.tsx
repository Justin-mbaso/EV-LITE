import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function SidebarFooter() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/auth/sign-in", { replace: true });
  };

  return (
    <div className="border-t border-slate-200/80 p-3">
      <Button
        variant="ghost"
        className="w-full justify-start rounded-xl py-3 font-medium text-slate-600 hover:bg-slate-100 hover:text-ev-navy"
        onClick={handleLogout}
      >
        <LogOut className="mr-1 size-4 text-slate-400" aria-hidden="true" />
        Logout
      </Button>
    </div>
  );
}
