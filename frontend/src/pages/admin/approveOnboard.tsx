import { ClipboardCheck, Database, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const ApproveOnboardPage = () => (
  <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:py-9" aria-labelledby="approval-queue-title">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.15em] text-ev-green">Admin workspace</p>
        <h1 id="approval-queue-title" className="mt-2 text-3xl font-bold tracking-tight text-ev-navy sm:text-4xl">Approvals</h1>
        <p className="mt-2 text-sm text-slate-600">Review onboarding submissions when a verified queue is available.</p>
      </div>
      <Link to="/admin" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green"><ArrowLeft className="size-4" aria-hidden="true" />Admin overview</Link>
    </header>
    <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center sm:p-12" role="status">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-ev-green"><ClipboardCheck className="size-7" aria-hidden="true" /></span>
      <h2 className="mt-4 text-xl font-bold text-ev-navy">No approval queue is connected</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Approval records cannot be loaded in this interface. No sample applications are shown and no approval actions are available.</p>
      <p className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-500"><Database className="size-4" aria-hidden="true" />Data source unavailable</p>
    </section>
  </main>
);

export default ApproveOnboardPage;
