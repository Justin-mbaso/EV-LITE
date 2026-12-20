import { Link } from "react-router-dom";
import UnauthorizedSvg from "@/assets/401.svg";
import { ShieldAlert } from "lucide-react";

const UnauthorizedPage = () => {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7f8] px-4 py-12 text-center">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700"><ShieldAlert className="size-7" aria-hidden="true" /></span>
      <img src={UnauthorizedSvg} alt="" aria-hidden="true" className="mx-auto mt-4 hidden h-36 w-48 object-contain opacity-80 sm:block" />
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ev-navy">Access denied</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        You don't have permission to access this resource.
      </p>
      <div className="flex gap-3">
        <Link
          to="/auth/sign-in"
          className="rounded-xl bg-ev-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green focus-visible:ring-offset-2"
        >
          Sign In
        </Link>
        <Link to="/dashboard/overview" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green">
          Go to Dashboard
        </Link>
      </div>
      </section>
    </main>
  );
};

export default UnauthorizedPage;
