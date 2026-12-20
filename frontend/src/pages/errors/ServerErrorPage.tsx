import { RotateCw, ServerCrash } from "lucide-react";
import { Link } from "react-router-dom";

export default function ServerErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7f8] px-4 py-12 text-center">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><ServerCrash className="size-7" aria-hidden="true" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-ev-navy">Something went wrong</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">An unexpected server error occurred. Please try again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="inline-flex items-center gap-2 rounded-xl bg-ev-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green focus-visible:ring-offset-2"><RotateCw className="size-4" aria-hidden="true" />Reload</button>
          <Link to="/dashboard/overview" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green">Back to dashboard</Link>
        </div>
      </section>
    </main>
  );
}
