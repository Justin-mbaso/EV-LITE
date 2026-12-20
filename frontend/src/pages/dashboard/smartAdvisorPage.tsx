import { Brain, Info, PlugZap } from "lucide-react";
import { AdvisorConversationExperience } from "@/components/advisor/advisorConversationExperience";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { usePrimaryVehicle } from "@/services/hooks/vehicles";

export default function SmartAdvisorPage() {
  const { user } = useAuth();
  const vehicleQuery = usePrimaryVehicle(user?.userId ?? "");
  const vehicleContextMessage = vehicleQuery.isPending
    ? "Checking your saved primary vehicle…"
    : vehicleQuery.isError
      ? "Your saved vehicle could not be loaded. Vehicle-specific context is unavailable until you retry."
      : vehicleQuery.data
        ? "Your saved primary vehicle is available as private context for relevant questions."
        : "No primary vehicle is saved. General EV questions work; vehicle-specific context is unavailable.";

  return (
    <main className="min-h-full min-w-0 bg-ev-surface px-4 py-5 sm:px-6 sm:py-7">
      <div className="mx-auto min-w-0 max-w-screen-2xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ev-navy text-emerald-300 shadow-sm"><Brain className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ev-green">EV-LITE intelligence</p>
              <h1 className="text-2xl font-bold tracking-tight text-ev-navy sm:text-3xl">Smart Advisor</h1>
              <p className="mt-0.5 text-sm text-slate-600">Ask practical questions about your electric vehicle and charging.</p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-5 text-slate-600 shadow-sm">
            <PlugZap className="mt-0.5 size-4 shrink-0 text-ev-green" aria-hidden="true" />
            <div className="min-w-0">
              <span>{vehicleContextMessage} Station availability and live charger telemetry are not provided.</span>
              {vehicleQuery.isError && <Button type="button" variant="link" size="sm" className="ml-1 h-auto p-0 text-ev-green" onClick={() => void vehicleQuery.refetch()} disabled={vehicleQuery.isFetching}>Retry lookup</Button>}
            </div>
          </div>
        </header>

        <div className="flex items-start gap-2 rounded-xl bg-emerald-50/80 px-3 py-2.5 text-xs leading-5 text-emerald-950 sm:px-4">
          <Info className="mt-0.5 size-4 shrink-0 text-ev-green" aria-hidden="true" />
          <p>Estimates use only the information you provide and available saved specifications. Unknown values remain unknown; station listings are not live availability data.</p>
        </div>

        <AdvisorConversationExperience variant="full" />
      </div>
    </main>
  );
}
