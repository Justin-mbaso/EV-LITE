import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import NetworkBanner from "@/components/NetworkBanner";
import { useAuth } from "@/context/AuthContext";

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const links = [
    { href: "/admin", label: "Admin overview", icon: LayoutDashboard },
    { href: "/admin/approve-onboard", label: "Approvals", icon: ShieldCheck },
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/auth/sign-in", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#f5f7f8] text-ev-navy">
      <NetworkBanner />
      {menuOpen && <button type="button" aria-label="Close admin navigation" className="fixed inset-0 z-40 bg-ev-navy/40 lg:hidden" onClick={() => setMenuOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[min(320px,85vw)] flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`} aria-label="Admin navigation">
        <Link to="/admin" className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-6" onClick={() => setMenuOpen(false)}>
          <img src="/evlite-mark.svg" alt="" className="size-7" aria-hidden="true" />
          <span className="text-base font-extrabold tracking-tight">EV-LITE <span className="font-medium text-slate-400">Admin</span></span>
        </Link>
        <nav className="flex-1 px-3 py-6" aria-label="Admin workspace">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
          <ul className="space-y-1">
            {links.map(({ href, label, icon: Icon }) => {
              const active = location.pathname === href;
              return <li key={href}><Link to={href} onClick={() => setMenuOpen(false)} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${active ? "bg-emerald-50 text-emerald-900" : "text-slate-600 hover:bg-slate-50 hover:text-ev-navy"}`}><Icon className="size-4" aria-hidden="true" />{label}</Link></li>;
            })}
          </ul>
        </nav>
        <div className="border-t border-slate-100 p-3"><button type="button" onClick={() => void handleLogout()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-ev-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green"><LogOut className="size-4" aria-hidden="true" />Log out</button></div>
      </aside>
      <div className="min-h-screen min-w-0 lg:ml-[320px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><button type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green lg:hidden">{menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}</button><span className="truncate text-sm font-semibold text-slate-500">EV-LITE / Admin</span></div>
          <span className="flex size-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900" role="img" aria-label="Account avatar">AA</span>
        </header>
        <main className="min-w-0"><Outlet /></main>
      </div>
    </div>
  );
}
