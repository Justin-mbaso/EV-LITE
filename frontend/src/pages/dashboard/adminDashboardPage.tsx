import { BarChart3, Database, MapPin, Users, Zap } from "lucide-react";

const adminAreas = [
  { label: "Station inventory", detail: "Verified station records", icon: MapPin },
  { label: "User directory", detail: "Registered accounts", icon: Users },
  { label: "Session records", detail: "App-managed records", icon: Zap },
  { label: "Analytics", detail: "Verified platform totals", icon: BarChart3 },
];

export default function AdminDashboardPage() {
  return (
    <div className="min-h-full bg-[#f5f7f8]">
      <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:py-9" aria-labelledby="admin-dashboard-title">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.15em] text-ev-green">EV-LITE workspace</p>
          <h1 id="admin-dashboard-title" className="mt-2 text-3xl font-bold tracking-tight text-ev-navy sm:text-4xl">Admin dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">A consistent admin workspace for station, account and session oversight.</p>
        </header>

        <section className="relative isolate overflow-hidden rounded-[28px] bg-ev-navy p-6 text-white shadow-xl sm:p-9" aria-labelledby="admin-data-status-title">
          <div className="absolute -right-12 -top-16 size-64 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden="true" />
          <div className="relative flex max-w-2xl items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300"><Database className="size-6" aria-hidden="true" /></span>
            <div>
              <h2 id="admin-data-status-title" className="text-xl font-bold sm:text-2xl">Admin data is unavailable</h2>
              <p className="mt-2 text-sm leading-6 text-white/75">This dashboard does not have a connected admin data source. Sample totals and station records are not shown as live information.</p>
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Admin data areas">
          {adminAreas.map(({ label, detail, icon: Icon }) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,0.035)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-ev-green"><Icon className="size-5" aria-hidden="true" /></div>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">Unavailable</span>
              </div>
              <h3 className="mt-5 font-bold text-ev-navy">{label}</h3>
              <p className="mt-1 text-sm text-slate-500">{detail} are not connected.</p>
            </article>
          ))}
        </section>

        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 sm:p-9" aria-labelledby="admin-management-title">
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-ev-green"><MapPin className="size-6" aria-hidden="true" /></div>
            <h2 id="admin-management-title" className="mt-4 text-lg font-bold text-ev-navy">Management tools are not connected</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Station editing, user management and operational reporting require verified admin services. This screen does not send updates or simulate changes.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
