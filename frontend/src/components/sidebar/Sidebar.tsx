import { useNavigationItems } from "@/hooks/useNavigationItems";
import { useSidebar } from "@/hooks/useSidebar";
import { SidebarContent } from "./SidebarContent";

interface SidebarProps {
  isActiveRoute: (href: string) => boolean;
  onNavigate: (href: string) => void;
  onStoreSelect: (storeId: string) => void;
}

export function Sidebar({
  isActiveRoute,
  onNavigate,
  onStoreSelect,
}: SidebarProps) {
  const { sidebarOpen, isMobile, handleClose } = useSidebar();
  const { navigationItems } = useNavigationItems();

  return (
    <>
      {/* Mobile Overlay */}
      {sidebarOpen && isMobile && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-ev-navy/35 backdrop-blur-[2px]"
          onClick={handleClose}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="EV-LITE navigation"
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-[320px] flex-col overflow-y-auto border-r border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 transition-transform duration-300 ease-in-out lg:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent
          navigationItems={navigationItems}
          isActiveRoute={isActiveRoute}
          onNavigate={onNavigate}
          onStoreSelect={onStoreSelect}
        />
      </aside>
    </>
  );
}
