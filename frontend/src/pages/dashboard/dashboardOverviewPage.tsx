import {
  ArrowRight,
  BatteryCharging,
  MapPin,
  Sparkles,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";

import { SessionCard } from "@/components/sessions/SessionCard";
import { Button } from "@/components/ui/button";
import { useChargingSessions } from "@/services/hooks";
import { VehicleProfileDialog } from "@/components/vehicles/VehicleProfileDialog";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { useResolvedPrimaryVehicle } from "@/services/hooks/resolvedVehicle";

const quickActions = [
  {
    icon: MapPin,
    title: "Find charging stations",
    description: "Browse station listings and map locations.",
    href: "/dashboard/charging-stations",
  },
  {
    icon: Sparkles,
    title: "Plan with Smart Advisor",
    description: "Review suggestions for your next stop.",
    href: "/dashboard/smart-advisor",
  },
  {
    icon: BatteryCharging,
    title: "My Charging",
    description: "Create and review app-managed session records.",
    href: "/dashboard/my-charging",
  },
];

export default function DashboardOverviewPage() {
  const [profileOpen, setProfileOpen] = useState(false);
  const [focusSpecifications, setFocusSpecifications] = useState(false);
  const resolvedVehicle = useResolvedPrimaryVehicle();
  const vehicleQuery = resolvedVehicle.primaryQuery;
  const sessionsQuery = useChargingSessions({ filter: "recent", limit: "3" });
  const vehicle = resolvedVehicle.profile;
  const catalogue = resolvedVehicle.catalogue;
  const { fields } = resolvedVehicle;
  const usableCapacity = fields.batteryCapacityUsableKWh.value;
  const unclassifiedCapacity = fields.batteryCapacityKWh.value;
  const grossCapacity = fields.batteryCapacityGrossKWh.value;
  const maxAcPower = fields.maxAcChargingPowerKw.value;
  const maxDcPower = fields.maxDcChargingPowerKw.value;
  const connectors = resolvedVehicle.connectors;
  const selectedConfiguration = catalogue
    ? [
        catalogue.identity.trim,
        catalogue.identity.batteryConfiguration,
        catalogue.identity.drivetrain?.toUpperCase(),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const additionalVehicleDetailsLoading =
    Boolean(vehicle) &&
    (resolvedVehicle.recognitionQuery.isFetching ||
      (Boolean(vehicle?.catalogueVariantId) &&
        resolvedVehicle.specificationQuery.isFetching));
  const additionalVehicleDetailsError =
    Boolean(vehicle) &&
    (resolvedVehicle.recognitionQuery.isError ||
      (Boolean(vehicle?.catalogueVariantId) &&
        resolvedVehicle.specificationQuery.isError)) &&
    !additionalVehicleDetailsLoading;
  if (vehicleQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6" role="status" aria-live="polite">
        Loading your vehicle overview…
      </div>
    );
  }

  if (vehicleQuery.isError || !vehicle) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-labelledby="overview-title">
        <h1 id="overview-title" className="text-2xl font-bold text-ev-navy">Your EV overview</h1>
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950" role="alert">
          Your primary vehicle profile is unavailable. Retry the profile check to continue.
        </div>
        <Button className="mt-4" onClick={() => void vehicleQuery.refetch()} disabled={vehicleQuery.isFetching}>
          {vehicleQuery.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </section>
    );
  }

  const vehicleIdentity = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
    .filter(Boolean)
    .join(" ");

  return (
    <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:py-9" aria-labelledby="overview-title">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ev-green">Your overview</p>
          <h1 id="overview-title" className="mt-1 text-2xl font-bold tracking-tight text-ev-navy sm:text-3xl">
            Your EV, at a glance
          </h1>
          <p className="mt-2 text-sm text-slate-600">Your vehicle and recent charging activity.</p>
        </div>
        <Button type="button" onClick={() => { setFocusSpecifications(false); setProfileOpen(true); }} className="rounded-xl bg-ev-green text-white hover:bg-green-700">
            View vehicle profile <ArrowRight className="ml-2 size-4" aria-hidden="true" />
        </Button>
      </header>

      <section className="relative isolate overflow-hidden rounded-[28px] bg-ev-navy p-5 text-white shadow-xl shadow-slate-900/10 sm:p-8 lg:p-10" aria-label="Primary vehicle overview">
        <div className="pointer-events-none absolute -right-20 -top-28 -z-10 size-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200">
                Primary vehicle
              </span>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                Reviewed by you
              </span>
            </div>
            <p className="mt-6 text-sm font-medium text-slate-300">Your vehicle</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{vehicleIdentity}</h2>
            {selectedConfiguration && (
              <div className="mt-4 max-w-xl rounded-xl border border-white/15 bg-white/5 p-3 text-xs leading-5 text-slate-200" role="note">
                <p className="font-semibold text-emerald-200">Configuration selected by you</p>
                <p className="mt-1">{selectedConfiguration}</p>
                {catalogue && !catalogue.identity.trim && !catalogue.identity.batteryConfiguration && (
                  <p className="mt-1 text-slate-300">Exact trim details are not available.</p>
                )}
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              {usableCapacity != null && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <BatteryCharging className="size-4 text-emerald-300" aria-hidden="true" />
                  {usableCapacity} kWh usable
                </span>
              )}
              {unclassifiedCapacity != null && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <BatteryCharging className="size-4 text-emerald-300" aria-hidden="true" />
                  {unclassifiedCapacity} kWh capacity (type unspecified)
                </span>
              )}
              {grossCapacity != null && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <BatteryCharging className="size-4 text-emerald-300" aria-hidden="true" />
                  {grossCapacity} kWh gross
                </span>
              )}
              {maxAcPower != null && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <Zap className="size-4 text-emerald-300" aria-hidden="true" />
                  {maxAcPower} kW max AC
                </span>
              )}
              {maxDcPower != null && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <Zap className="size-4 text-emerald-300" aria-hidden="true" />
                  {maxDcPower} kW max DC
                </span>
              )}
              {connectors.length > 0 && (
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
                  <Zap className="size-4 text-emerald-300" aria-hidden="true" />
                  Connectors: {connectors.map((connector) => connector.standard).join(", ")}
                </span>
              )}
              {additionalVehicleDetailsLoading && (
                <span className="basis-full text-sm text-slate-300" role="status" aria-live="polite">
                  Loading additional vehicle details…
                </span>
              )}
              {additionalVehicleDetailsError && (
                <div className="basis-full text-sm text-amber-100" role="alert">
                  Additional vehicle details could not be loaded. {" "}
                  <button
                    type="button"
                    className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    onClick={() => {
                      void resolvedVehicle.recognitionQuery.refetch();
                      if (vehicle.catalogueVariantId) {
                        void resolvedVehicle.specificationQuery.refetch();
                      }
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}
              {usableCapacity == null &&
                unclassifiedCapacity == null &&
                grossCapacity == null &&
                maxAcPower == null &&
                maxDcPower == null &&
                connectors.length === 0 &&
                !additionalVehicleDetailsLoading &&
                !additionalVehicleDetailsError && (
                <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-slate-300">
                  Detailed specifications not provided
                </span>
                )}
            </div>
            <Button type="button" variant="secondary" className="mt-7 rounded-xl bg-white text-ev-navy hover:bg-emerald-50" onClick={() => { setFocusSpecifications(true); setProfileOpen(true); }}>
              View saved specifications
            </Button>
          </div>

          <div className="relative min-w-0">
            <VehicleImage
              candidates={resolvedVehicle.images.front}
              className="relative flex aspect-[4/3] min-h-60 w-full flex-col items-center justify-center overflow-visible text-center sm:min-h-72 lg:min-h-80"
              imageClassName="absolute inset-0 size-full"
              captionPosition="below"
              captionClassName="text-center text-[11px] text-slate-400"
              emptyTitle="Vehicle image unavailable"
              emptyDescription="Available vehicle specifications remain shown here."
            />
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3" aria-label="Quick actions">
        {quickActions.map(({ icon: Icon, title, description, href }) => (
          <Link
            key={href}
            to={href}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-ev-green">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <ArrowRight className="size-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-ev-green" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-bold text-ev-navy">{title}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
          </Link>
        ))}
      </section>

      <section className="space-y-4" aria-labelledby="recent-sessions-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="recent-sessions-title" className="text-lg font-bold text-ev-navy">Recent session records</h2>
            <p className="mt-1 text-sm text-slate-500">App-managed records are separate from live charger telemetry.</p>
          </div>
          <Button asChild variant="ghost" className="text-ev-green hover:bg-emerald-50 hover:text-green-800">
            <Link to="/dashboard/my-charging">Open My Charging <ArrowRight className="ml-1 size-4" aria-hidden="true" /></Link>
          </Button>
        </div>

        {sessionsQuery.isPending && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600" role="status" aria-live="polite">
            Loading recent session records…
          </div>
        )}
        {sessionsQuery.isError && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950" role="alert">
            <p>Recent session records could not be loaded.</p>
            <Button variant="outline" className="mt-3" onClick={() => void sessionsQuery.refetch()} disabled={sessionsQuery.isFetching}>
              {sessionsQuery.isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        )}
        {sessionsQuery.isSuccess && sessionsQuery.data.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ev-green">
                <BatteryCharging className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold text-ev-navy">No session records yet</h3>
                <p className="mt-1 max-w-xl text-sm leading-6 text-slate-600">
                  Your overview is ready. App-managed records appear here; they do not confirm physical charging.
                </p>
                <Button asChild className="mt-4 rounded-xl bg-ev-green text-white hover:bg-green-700">
                  <Link to="/dashboard/my-charging">Create an app session</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
        {sessionsQuery.isSuccess && sessionsQuery.data.length > 0 && (
          <div className="grid gap-3 lg:grid-cols-2">
            {sessionsQuery.data.slice(0, 2).map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        )}
      </section>
      <VehicleProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        vehicle={vehicle}
        resolvedVehicle={resolvedVehicle}
          focusSpecifications={focusSpecifications}
      />
    </main>
  );
}
