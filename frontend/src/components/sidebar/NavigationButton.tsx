import { ChevronUp, ChevronDown } from "lucide-react";
import type { NavigationItem } from "@/hooks/useNavigationItems";

interface NavigationButtonProps {
  item: NavigationItem;
  isActive: boolean;
  onNavigate: (href: string) => void;
  onStoreSelect: (storeId: string) => void;
}

export function NavigationButton({
  item,
  isActive,
  onNavigate,
  onStoreSelect,
}: NavigationButtonProps) {
  if (item.children) {
    return (
      <div>
        <button
          onClick={item.onToggle}
          className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${
            isActive
              ? "bg-emerald-50 text-emerald-900"
              : "text-slate-600 hover:bg-slate-100 hover:text-ev-navy"
          }`}
        >
          <div className="flex items-center space-x-3">
            <item.icon className="size-4 text-current" />
            <span>{item.label}</span>
            {item.count && (
              <span className="text-xs text-slate-400">({item.count})</span>
            )}
          </div>
          {item.expanded ? (
            <ChevronUp className="size-4 text-slate-400" />
          ) : (
            <ChevronDown className="size-4 text-slate-400" />
          )}
        </button>

        {item.expanded && (
          <div className="ml-6 mt-1 space-y-1 border-l border-slate-200 pl-2">
            {item.children.map((child, childIndex) => (
              <button
                key={childIndex}
                onClick={() => onStoreSelect(child.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${
                  child.active
                    ? "bg-emerald-50 text-emerald-900"
                    : "text-slate-500 hover:bg-slate-100 hover:text-ev-navy"
                }`}
              >
                <div className="font-medium">{child.name}</div>
                {child.onboarded && (
                  <div className="mt-1 text-xs text-slate-400">
                    Onboarded: {child.onboarded}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={() => item.href && onNavigate(item.href)}
      aria-current={isActive ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${
        isActive
          ? "bg-emerald-50 text-emerald-900"
          : "text-slate-600 hover:bg-slate-100 hover:text-ev-navy"
      }`}
    >
      <item.icon className="size-4 text-current" />
      <span>{item.label}</span>
    </button>
  );
}
