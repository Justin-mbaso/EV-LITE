import { CarFront, House, ListChecks, UserRound } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { NavigationSessionProvider } from "@/context/NavigationSessionContext";
import { useAuth } from "@/context/AuthContext";
import NetworkBanner from "@/components/NetworkBanner";
import { BrandLogo } from "@/components/BrandLogo";
import { useEffect, useRef } from "react";
const destinations = [{ to: "/dashboard/home", title: "Home", Icon: House }, { to: "/dashboard/vehicle", title: "Vehicle", Icon: CarFront }, { to: "/dashboard/activity", title: "Activity", Icon: ListChecks }];
export default function DashboardLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    content.current?.focus({ preventScroll: true });
  }, [location.pathname]);
  const focused = location.pathname === "/dashboard/navigation";
  return <NavigationSessionProvider key={user?.userId}>
    <div className={focused ? "consumer-shell focused" : "consumer-shell"}>
      {!focused && <><a className="skip-link" href="#main-content">Skip to content</a>
        <aside className="consumer-rail"><NavLink className="consumer-brand" to="/dashboard/home" aria-label="EV-LITE Home"><BrandLogo variant="mark" decorative /></NavLink>
          <nav aria-label="Primary navigation">{destinations.map(({ to, title, Icon }) => <NavLink key={to} to={to}><Icon aria-hidden="true" /><span>{title}</span></NavLink>)}</nav>
          <NavLink className="consumer-account" to="/dashboard/account" aria-label="Account and settings"><UserRound aria-hidden="true" /></NavLink>
        </aside>
        <nav className="consumer-bottom" aria-label="Primary navigation">{destinations.map(({ to, title, Icon }) => <NavLink key={to} to={to}><Icon aria-hidden="true" /><span>{title}</span></NavLink>)}</nav>
      </>}
      <div ref={content} className="consumer-content" id="main-content" tabIndex={-1}><NetworkBanner /><Outlet /></div>
    </div>
  </NavigationSessionProvider>;
}
