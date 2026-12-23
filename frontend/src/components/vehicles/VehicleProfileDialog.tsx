import { useEffect, useMemo, useRef, useState } from "react";
import { BatteryCharging, PlugZap, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import type { VehicleSpecificationCandidate } from "@/services/api/modules/vehicleSpecifications";
import type { VehicleProfile } from "@/services/api/modules/vehicles";
import {
  useVehicleSpecificationLookup,
} from "@/services/hooks/vehicleSpecifications";
import { useUpdateVehicleProfile } from "@/services/hooks/vehicles";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import type { ResolvedPrimaryVehicle } from "@/services/hooks/resolvedVehicle";

function Spec({ label, value, alternative }: { label: string; value: string | null; alternative?: string }) {
  if (value == null) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-2 text-sm font-semibold text-ev-navy">{value}</dd>
      {alternative && <dd className="mt-2 border-t border-slate-100 pt-2 text-[11px] leading-4 text-amber-800">{alternative}</dd>}
    </div>
  );
}

function displayValue(value: unknown, unit?: string): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return `${value}${unit ? ` ${unit}` : ""}`;
  }
  if (typeof value === "string" && value.trim()) {
    return `${value}${unit ? ` ${unit}` : ""}`;
  }
  return null;
}

function candidateLabel(candidate: VehicleSpecificationCandidate): string {
  const variant = candidate.identity.trim ?? (
    candidate.identity.variant && !/grouping|unspecified/i.test(candidate.identity.variant)
      ? candidate.identity.variant
      : undefined
  );
  return [variant, candidate.identity.batteryConfiguration, candidate.identity.drivetrain?.toUpperCase(), candidate.identity.markets.length ? `Market: ${candidate.identity.markets.join(", ")}` : "Market unknown"]
    .filter(Boolean)
    .join(" · ") || "Configuration details not provided";
}

function CandidateFacts({ candidate }: { candidate: VehicleSpecificationCandidate }) {
  const specifications = candidate.specifications;
  const connectors = candidate.connectors.length
    ? candidate.connectors
        .map((connector) => connector.originalLabel + " (" + connector.kind.replace("_", " ") + ")")
        .join(", ")
    : null;
  const facts: Array<[string, string | null]> = [
    ["Drivetrain", candidate.identity.drivetrain?.toUpperCase() ?? null],
    ["Trim", candidate.identity.trim ?? null],
    ["Battery configuration", candidate.identity.batteryConfiguration ?? null],
    ["Capacity (type unspecified)", displayValue(specifications.batteryCapacityKWh, "kWh")],
    ["Usable capacity", displayValue(specifications.batteryCapacityUsableKWh, "kWh")],
    ["Gross capacity", displayValue(specifications.batteryCapacityGrossKWh, "kWh")],
    ["Maximum AC charging", displayValue(specifications.maxAcChargingPowerKw, "kW")],
    ["Maximum DC charging", displayValue(specifications.maxDcChargingPowerKw, "kW")],
    ["Connectors", connectors],
  ];
  const availableFacts = facts.filter(
    (fact): fact is [string, string] => fact[1] !== null
  );

  if (availableFacts.length === 0) {
    return <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Additional vehicle details are not available for this option.</p>;
  }

  return (
    <div
      role="group"
      aria-label="Configuration details"
      className="mt-3 grid gap-x-4 gap-y-2 rounded-lg bg-slate-50 p-3 text-xs"
    >
      {availableFacts.map(([label, value]) => (
        <span key={label} className="grid grid-cols-[minmax(7rem,0.8fr)_1fr] gap-2">
          <span className="font-medium text-slate-500">{label}</span>
          <span className="text-slate-800">{value}</span>
        </span>
      ))}
    </div>
  );
}

export function VehicleProfileDialog({
  open,
  onOpenChange,
  vehicle,
  resolvedVehicle,
  onEditIdentity,
  focusSpecifications = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleProfile;
  resolvedVehicle: ResolvedPrimaryVehicle;
  focusSpecifications?: boolean;
  onEditIdentity?:()=>void;
}) {
  const { user } = useAuth();
  const specificationsRef = useRef<HTMLElement>(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [variantConfirmed, setVariantConfirmed] = useState(false);
  const [variantPickerOpen, setVariantPickerOpen] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const catalogueQuery = resolvedVehicle.specificationQuery;
  const lookupParams = useMemo(
    () =>
      open && (!vehicle.catalogueVariantId || variantPickerOpen)
        ? {
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            ...(vehicle.trim ? { trim: vehicle.trim } : {}),
          }
        : null,
    [open, variantPickerOpen, vehicle.catalogueVariantId, vehicle.make, vehicle.model, vehicle.trim, vehicle.year]
  );
  const lookupQuery = useVehicleSpecificationLookup(lookupParams);
  const updateVehicleMutation = useUpdateVehicleProfile(user?.userId ?? "");
  const catalogue = resolvedVehicle.catalogue;
  const specs = catalogue?.specifications ?? {};
  const fields = resolvedVehicle.fields;
  const rearVehicleImages = resolvedVehicle.images.rear;
  const selectedCandidate = lookupQuery.data?.candidates.find(
    (candidate) => candidate.id === selectedVariantId
  );
  const hasIdentityDetails = Boolean(vehicle.vin || catalogue);
  const batteryDescription = fields.batteryDescription.value;
  const batteryDescriptionCapacity = batteryDescription?.match(/([\d.]+)\s*kwh/i)?.[1];
  const batteryDescriptionRepeatsCapacity =
    fields.batteryCapacityKWh.value != null &&
    batteryDescriptionCapacity != null &&
    Number(batteryDescriptionCapacity) === fields.batteryCapacityKWh.value;

  useEffect(() => {
    if (!open || !focusSpecifications) return;
    const frame = requestAnimationFrame(() =>
      specificationsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
    return () => cancelAnimationFrame(frame);
  }, [focusSpecifications, open]);

  useEffect(() => {
    if (open) {
      setSelectedVariantId("");
      setVariantConfirmed(false);
      setVariantPickerOpen(false);
      setAttachmentError(null);
    }
  }, [open]);

  const attachSelectedVariant = async () => {
    if (!selectedCandidate || !variantConfirmed) return;
    setAttachmentError(null);
    try {
      await updateVehicleMutation.mutateAsync({
        vehicleId: vehicle.id,
        payload: { catalogueVariantId: selectedCandidate.id, confirmed: true },
      });
      setVariantPickerOpen(false);
      setSelectedVariantId("");
      setVariantConfirmed(false);
    } catch {
      setAttachmentError("The selected variant could not be saved. Your existing profile values were not changed.");
    }
  };

  const catalogueAlternative = (profileValue: number | undefined, catalogValue: unknown, unit: string) =>
    profileValue != null && catalogValue != null && String(profileValue) !== String(catalogValue)
      ? displayValue(catalogValue, unit)
        ? `Available model data lists ${displayValue(catalogValue, unit)}; your saved value remains unchanged.`
        : undefined
      : undefined;
  const specificationItems: Array<{ label: string; value: string | null; alternative?: string }> = [
    { label: "Gross battery capacity", value: displayValue(fields.batteryCapacityGrossKWh.value, "kWh"), alternative: catalogueAlternative(vehicle.batteryCapacityGrossKWh, specs.batteryCapacityGrossKWh, "kWh") },
    { label: "Usable battery capacity", value: displayValue(fields.batteryCapacityUsableKWh.value, "kWh"), alternative: catalogueAlternative(vehicle.batteryCapacityUsableKWh, specs.batteryCapacityUsableKWh, "kWh") },
    { label: "Capacity (type unspecified)", value: displayValue(fields.batteryCapacityKWh.value, "kWh"), alternative: catalogueAlternative(vehicle.batteryCapacityKWh, specs.batteryCapacityKWh, "kWh") },
    { label: "Battery chemistry", value: displayValue(fields.batteryChemistry.value) },
    ...(!batteryDescriptionRepeatsCapacity && batteryDescription ? [{ label: "Battery description", value: displayValue(batteryDescription) }] : []),
    { label: "Nominal battery voltage", value: displayValue(specs.batteryNominalVoltageV, "V") },
    { label: "Maximum AC charging", value: displayValue(fields.maxAcChargingPowerKw.value, "kW"), alternative: catalogueAlternative(vehicle.maxAcChargingPowerKw, specs.maxAcChargingPowerKw, "kW") },
    { label: "Maximum DC charging", value: displayValue(fields.maxDcChargingPowerKw.value, "kW"), alternative: catalogueAlternative(vehicle.maxDcChargingPowerKw, specs.maxDcChargingPowerKw, "kW") },
    { label: fields.drivetrain.source === "recognition" ? "Reported drivetrain" : "Drivetrain", value: displayValue(fields.drivetrain.value?.toUpperCase()) },
    { label: "Body style", value: displayValue(specs.bodyStyle) },
    { label: "Energy consumption", value: displayValue(specs.energyConsumptionWhPerKm, "Wh/km") },
  ].filter((item): item is { label: string; value: string; alternative?: string } => item.value != null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92dvh] max-h-[92dvh] w-full max-w-4xl flex-col gap-0 overflow-hidden rounded-2xl border-slate-200 bg-[#f8faf9] p-0 sm:max-w-4xl sm:rounded-3xl">
        <DialogHeader className="shrink-0 border-b border-slate-200 bg-white px-5 py-4 pr-12 text-left sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Selected vehicle</p>
          <DialogTitle className="mt-1 text-xl font-bold text-ev-navy sm:text-2xl">
            {[vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ")}
          </DialogTitle>
          <DialogDescription>
            Your saved vehicle details and available model specifications.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <section className={`grid gap-4 ${hasIdentityDetails ? "md:grid-cols-[0.72fr_1.28fr]" : ""}`} aria-label="Vehicle identity">
            <div className="relative min-w-0">
              <VehicleImage
                candidates={rearVehicleImages}
                className="relative flex min-h-[220px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_55%_54%,#e0f5eb_0%,#eff6f3_48%,#f8fafc_100%)] text-center md:min-h-[276px]"
                imageClassName="absolute inset-0 size-full scale-125 object-contain"
                imageFit="contain"
                captionClassName="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#f5faf7]/95 via-[#f5faf7]/70 to-transparent px-4 pb-3 pt-9 text-left text-[11px] font-medium text-slate-700"
                emptyTitle="Vehicle image unavailable"
                emptyDescription="Available vehicle specifications are shown below."
              />
              <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-white/80 bg-white/90 px-3 py-1 text-xs font-medium text-slate-700 shadow-sm">
                Confirmed by you
              </span>
            </div>
            {hasIdentityDetails && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
              {vehicle.vin && <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600"><span className="font-medium text-ev-navy">VIN</span><span className="ml-2 font-mono text-xs">{vehicle.vin}</span></p>}
              {catalogue && (
                <div className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
                  <p className="text-xs font-medium text-emerald-800">Configuration selected by you</p>
                  <p className="mt-1">{candidateLabel(catalogue)}</p>
                  {!catalogue.identity.trim && !catalogue.identity.batteryConfiguration && <p className="mt-1 text-xs text-slate-500">Exact trim and battery details are not available.</p>}
                </div>
              )}
              </div>
            )}
          </section>

          <section ref={specificationsRef} className="mt-7 scroll-mt-4" aria-labelledby="vehicle-profile-specifications">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="vehicle-profile-specifications" className="text-lg font-bold text-ev-navy">Vehicle specifications</h2>
                <p className="mt-1 text-sm text-slate-500">Available details for this vehicle.</p>
              </div>
            </div>
            {vehicle.catalogueVariantId && catalogueQuery.isLoading ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600" role="status">Loading shared specifications…</p>
            ) : vehicle.catalogueVariantId && catalogueQuery.isError ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                <p>Vehicle specifications could not be loaded. Your saved profile details remain available below.</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void catalogueQuery.refetch()} disabled={catalogueQuery.isFetching}>Retry</Button>
              </div>
            ) : null}
            {resolvedVehicle.recognitionQuery.isError && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                <span>Some vehicle details could not be loaded. Your saved profile details are still shown.</span>
                <Button type="button" variant="outline" size="sm" onClick={() => void resolvedVehicle.recognitionQuery.refetch()} disabled={resolvedVehicle.recognitionQuery.isFetching}>
                  Retry
                </Button>
              </div>
            )}
            {specificationItems.length > 0 ? (
              <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {specificationItems.map((item) => (
                  <Spec key={item.label} label={item.label} value={item.value} alternative={item.alternative} />
                ))}
              </dl>
            ) : !catalogueQuery.isLoading && (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">Vehicle specifications are not available yet.</p>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 font-semibold text-ev-navy"><PlugZap className="size-4 text-emerald-700" aria-hidden="true" />Charge ports and connector standards</div>
              {resolvedVehicle.connectors.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {resolvedVehicle.connectors.map((connector) => (
                    <li key={connector.standard} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900">
                      <span>{connector.standard}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-slate-600">Connector details are not available yet.</p>}
            </div>

            {Array.isArray(specs.ratedRange) && specs.ratedRange.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="font-semibold text-ev-navy">Rated range</h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">{(specs.ratedRange as Array<{ km: number; cycle: string }>).map((range) => <li key={`${range.cycle}-${range.km}`} className="text-sm text-slate-700">{range.km} km · {range.cycle.toUpperCase()}</li>)}</ul>
              </div>
            )}

            {vehicle.catalogueVariantId && !variantPickerOpen && (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setSelectedVariantId("");
                  setVariantConfirmed(false);
                  setVariantPickerOpen(true);
                }}
              >
                Change configuration
              </Button>
            )}
          </section>

          {(!vehicle.catalogueVariantId || variantPickerOpen) && (
            <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="profile-catalogue-match">
              <h2 id="profile-catalogue-match" className="font-bold text-ev-navy">{vehicle.catalogueVariantId ? "Review or change your configuration" : "Choose a vehicle configuration"}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Your saved vehicle details stay as they are. Choose an option only if it matches your vehicle; leave it unselected if you are unsure.</p>
              {lookupQuery.isLoading ? (
                <p className="mt-3 text-sm text-slate-600" role="status">Checking available configurations…</p>
              ) : lookupQuery.isError ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                  <p>Vehicle configurations could not be loaded.</p>
                  <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void lookupQuery.refetch()} disabled={lookupQuery.isFetching}>Retry</Button>
                </div>
              ) : lookupQuery.data?.candidates.length ? (
                <div className="mt-4 space-y-3">
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950" role="note">
                    Choose the option that matches your vehicle. If the details do not identify yours clearly, leave the selection blank.
                  </p>
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-slate-700">Available configurations</legend>
                    {lookupQuery.data.candidates.map((candidate) => {
                      const label = candidateLabel(candidate);
                      return (
                        <label key={candidate.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm hover:border-emerald-400">
                          <input
                            type="radio"
                            name="existing-profile-catalogue-variant"
                            value={candidate.id}
                            checked={selectedVariantId === candidate.id}
                            onChange={() => { setSelectedVariantId(candidate.id); setVariantConfirmed(false); }}
                            className="mt-1 accent-emerald-700"
                          />
                          <span>
                            <span className="block font-semibold text-ev-navy">{candidate.identity.year} {candidate.identity.make} {candidate.identity.model}</span>
                            <span className="mt-1 block text-xs text-slate-600">{label}</span>
                            <CandidateFacts candidate={candidate} />
                            {!candidate.identity.trim && !candidate.identity.batteryConfiguration && <span className="mt-2 block text-xs text-slate-500">Exact trim and battery details are not available.</span>}
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                  {selectedCandidate && (
                    <div className="rounded-xl bg-slate-50 p-4" aria-live="polite">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Specifications for this option</p>
                      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                        <Spec label="Gross capacity" value={displayValue(selectedCandidate.specifications.batteryCapacityGrossKWh, "kWh")} />
                        <Spec label="Usable capacity" value={displayValue(selectedCandidate.specifications.batteryCapacityUsableKWh, "kWh")} />
                        <Spec label="Capacity (type unspecified)" value={displayValue(selectedCandidate.specifications.batteryCapacityKWh, "kWh")} />
                        <Spec label="Maximum AC charging" value={displayValue(selectedCandidate.specifications.maxAcChargingPowerKw, "kW")} />
                        <Spec label="Maximum DC charging" value={displayValue(selectedCandidate.specifications.maxDcChargingPowerKw, "kW")} />
                        <Spec label="Connector standards" value={displayValue(selectedCandidate.connectors.length ? selectedCandidate.connectors.map((connector) => connector.originalLabel).join(", ") : null)} />
                      </dl>
                      {!selectedCandidate.identity.trim && !selectedCandidate.identity.batteryConfiguration && <p className="mt-3 text-xs text-slate-600">Exact trim and battery details are not available for this option.</p>}
                      <p className="mt-3 text-xs text-slate-600">These details will be linked after you confirm this option.</p>
                      <label className="mt-4 flex items-start gap-2 text-sm text-slate-700">
                        <input type="checkbox" checked={variantConfirmed} onChange={(event) => setVariantConfirmed(event.target.checked)} className="mt-1 accent-emerald-700" />
                        <span>I confirm this option matches my vehicle.</span>
                      </label>
                      {attachmentError && <p className="mt-3 text-sm text-red-700" role="alert">{attachmentError}</p>}
                      <Button type="button" className="mt-4" disabled={!variantConfirmed || updateVehicleMutation.isPending} onClick={() => void attachSelectedVariant()}>
                        {updateVehicleMutation.isPending ? "Saving…" : "Confirm configuration"}
                      </Button>
                    </div>
                  )}
                  {lookupQuery.data.stale && <p className="text-xs text-amber-800" role="note">These configuration details may not reflect the latest information.</p>}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600">No additional configurations are available for this vehicle. You can keep using your saved details.</p>
              )}
            </section>
          )}

          <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="vehicle-telemetry-title">
            <div className="flex items-center gap-2"><BatteryCharging className="size-5 text-emerald-700" aria-hidden="true" /><h2 id="vehicle-telemetry-title" className="font-bold text-ev-navy">Owner-specific vehicle data</h2></div>
            <p className="mt-2 text-sm text-slate-600">Current battery level, battery health, odometer, and charging status are not available.</p>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Zap className="size-4" aria-hidden="true" />Vehicle connectivity is unavailable.</div>
          </section>
          {onEditIdentity&&<Button className="mt-6" variant="secondary" onClick={onEditIdentity}>Correct vehicle identity</Button>}
          <p className="mt-7 border-t border-slate-200 px-1 pt-4 text-xs leading-5 text-slate-500" role="note">
            AI recognition results are suggestions. Check them against your vehicle.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
