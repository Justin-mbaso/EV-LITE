import { ArrowRight, Database, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const DashboardPage = () => (
  <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:py-9" aria-labelledby="admin-overview-title">
    <header>
      <p className="text-sm font-semibold uppercase tracking-[0.15em] text-ev-green">EV-LITE workspace</p>
      <h1 id="admin-overview-title" className="mt-2 text-3xl font-bold tracking-tight text-ev-navy sm:text-4xl">Admin overview</h1>
      <p className="mt-2 text-sm text-slate-600">Review admin tools available in this workspace.</p>
    </header>
    <section className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8" role="status">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Database className="size-6" aria-hidden="true" /></span>
      <h2 className="mt-4 text-xl font-bold text-ev-navy">Admin data is not connected</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Verified analytics and station-management records are unavailable here. EV-LITE does not display sample counts as operational data.</p>
      <Link to="/admin/approve-onboard" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ev-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green focus-visible:ring-offset-2">Open approvals <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </section>
    <section className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><ShieldCheck className="size-5 text-ev-green" aria-hidden="true" /><h2 className="mt-3 font-semibold text-ev-navy">Account and access</h2><p className="mt-1 text-sm text-slate-500">Existing admin access rules remain in effect.</p></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><Database className="size-5 text-ev-green" aria-hidden="true" /><h2 className="mt-3 font-semibold text-ev-navy">Platform records</h2><p className="mt-1 text-sm text-slate-500">Data is shown when a verified source is connected.</p></div>
    </section>
  </main>
);

export default DashboardPage;
