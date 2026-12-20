import { PlugZap, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { useAuth } from "@/context/AuthContext";
import { usePrimaryVehicle } from "@/services/hooks";
import profileVehicleImage from "@/assets/evlite-onboarding-vehicle.png";

function Specification({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-2 text-sm font-semibold text-ev-navy">{value}</dd>
    </div>
  );
}

export default function VehicleProfilePage() {
  const { user } = useAuth();
  const query = usePrimaryVehicle(user?.userId ?? "");

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6" role="status" aria-live="polite">
        Loading your vehicle profile…
      </div>
    );
  }

  if (query.isError) {
    return (
      <section className="mx-auto max-w-5xl space-y-4 px-4 py-10 sm:px-6" aria-labelledby="vehicle-profile-title">
        <h1 id="vehicle-profile-title" className="text-2xl font-semibold text-ev-navy">My Vehicle</h1>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950" role="alert">
          We couldn’t load your vehicle profile. Retry to check the saved information.
        </div>
        <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? "Retrying…" : "Retry"}
        </Button>
      </section>
    );
  }

  const vehicle = query.data;
  if (!vehicle) return null;

  const identity = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
    .filter(Boolean)
    .join(" ");

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-9" aria-labelledby="vehicle-profile-title">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ev-green">Your vehicle</p>
          <h1 id="vehicle-profile-title" className="mt-1 text-2xl font-bold tracking-tight text-ev-navy sm:text-3xl">
            My Vehicle
          </h1>
          <p className="mt-2 text-sm text-slate-600">Specifications available in your saved profile.</p>
        </div>
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          Primary vehicle
        </span>
      </header>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" aria-label="Primary vehicle details">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr]">
          <VehicleImage
            candidates={[{
              url: profileVehicleImage,
              alt: "Illustrative electric vehicle; the image may not match your saved vehicle",
              source: "representative",
            }]}
            className="relative min-h-64 overflow-hidden bg-[radial-gradient(ellipse_at_60%_48%,#d7f0e2_0%,#eaf6ef_52%,#f8faf9_100%)] lg:min-h-[340px]"
            imageClassName="absolute inset-0 size-full object-cover object-[68%_center]"
            imageFit="cover"
            captionClassName="absolute inset-x-0 bottom-0 bg-gradient-to-t from-white/95 via-white/65 to-transparent px-5 pb-5 pt-12 text-left text-xs leading-5 text-slate-600"
            captionOverride="Illustrative image · not matched to your saved vehicle. A personal vehicle photo has not been added."
            emptyTitle="Illustrative image unavailable"
            emptyDescription="Saved vehicle specifications remain available beside this image."
          />
          <div className="p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Vehicle identity</p>
                <h2 className="mt-2 text-2xl font-bold text-ev-navy">{identity}</h2>
                <p className="mt-2 text-sm text-slate-600">Reviewed and confirmed by you. This is not manufacturer verification.</p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                User-confirmed
              </span>
            </div>
            {vehicle.vin && (
              <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span className="font-medium text-ev-navy">VIN</span>
                <span className="ml-3 font-mono text-xs tracking-wide">{vehicle.vin}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="vehicle-specs-title">
        <div>
          <h2 id="vehicle-specs-title" className="text-lg font-bold text-ev-navy">Specifications</h2>
          <p className="mt-1 text-sm text-slate-500">Only information saved to this profile is shown.</p>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Specification label="Battery capacity (type unspecified)" value={vehicle.batteryCapacityKWh == null ? "Not provided" : `${vehicle.batteryCapacityKWh} kWh`} />
          <Specification label="Usable battery capacity" value={vehicle.batteryCapacityUsableKWh == null ? "Not provided" : `${vehicle.batteryCapacityUsableKWh} kWh`} />
          <Specification label="Gross battery capacity" value={vehicle.batteryCapacityGrossKWh == null ? "Not provided" : `${vehicle.batteryCapacityGrossKWh} kWh`} />
          <Specification label="Maximum AC charging" value={vehicle.maxAcChargingPowerKw == null ? "Not provided" : `${vehicle.maxAcChargingPowerKw} kW`} />
          <Specification label="Maximum DC charging" value={vehicle.maxDcChargingPowerKw == null ? "Not provided" : `${vehicle.maxDcChargingPowerKw} kW`} />
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="vehicle-connectors-title">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ev-green">
            <PlugZap className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="vehicle-connectors-title" className="font-bold text-ev-navy">Connector compatibility</h2>
            <p className="mt-1 text-sm text-slate-500">Connector types saved in your profile.</p>
          </div>
        </div>
        {vehicle.supportedConnectorTypes?.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {vehicle.supportedConnectorTypes.map((connector) => (
              <li key={connector} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-900">
                {connector}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-slate-600">Not provided</p>
        )}
      </section>

      <p className="flex items-center gap-2 text-xs leading-5 text-slate-500">
        <Zap className="size-4 shrink-0 text-ev-green" aria-hidden="true" />
        Vehicle information is the profile you confirmed; missing specifications are left unknown.
      </p>
    </main>
  );
}
