import type { ReactNode } from "react";

interface MetricCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  className?: string;
}

export function MetricCard({
  icon,
  label,
  value,
  subtitle,
  className = "",
}: MetricCardProps) {
  return (
    <div className={`rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.035)] sm:p-5 ${className}`}>
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ev-green">{icon}</div>
        <div className="flex-1 min-w-0">
          <p className="text-xl font-bold tracking-tight text-ev-navy sm:text-2xl">{value}</p>
          <p className="mt-1 text-sm font-semibold text-slate-700">{label}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}
