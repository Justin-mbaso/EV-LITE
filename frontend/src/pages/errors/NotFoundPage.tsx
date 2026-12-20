import { Link } from "react-router-dom";
import NotFoundSvg from "@/assets/404.svg";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7f8] px-4 py-12 text-center">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <img src={NotFoundSvg} alt="" aria-hidden="true" className="mx-auto mb-6 h-56 w-full max-w-sm object-contain sm:h-64" />
        <h1 className="text-3xl font-bold tracking-tight text-ev-navy">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">The page you are looking for doesn’t exist.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/dashboard/overview" className="rounded-xl bg-ev-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green focus-visible:ring-offset-2">Go to dashboard</Link>
          <Link to="/auth/sign-in" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green">Sign in</Link>
        </div>
      </section>
    </main>
  );
}
