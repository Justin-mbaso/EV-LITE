import Logo from "@/components/logo";
import type { NavigationItem } from "@/hooks/useNavigationItems";
import { NavigationButton } from "./NavigationButton";
import { SidebarFooter } from "./SidebarFooter";

interface SidebarContentProps {
  navigationItems: NavigationItem[];
  isActiveRoute: (href: string) => boolean;
  onNavigate: (href: string) => void;
  onStoreSelect: (storeId: string) => void;
}

export function SidebarContent({
  navigationItems,
  isActiveRoute,
  onNavigate,
  onStoreSelect,
}: SidebarContentProps) {
  return (
    <>
      {/* Logo */}
      <Logo />

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5" aria-label="Main navigation">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
          Workspace
        </p>
        <ul className="space-y-1">
          {navigationItems.map((item, index) => (
            <li key={index}>
              <NavigationButton
                item={item}
                isActive={isActiveRoute(item.href || "")}
                onNavigate={onNavigate}
                onStoreSelect={onStoreSelect}
              />
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <SidebarFooter />
    </>
  );
}
