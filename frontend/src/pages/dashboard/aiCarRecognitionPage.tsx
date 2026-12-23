import { vehicleImageCandidates } from "@/utils/vehicleImages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { imageBackendUrl } from "@/services/api/modules/vehicleImages";
import { VehicleIdentitySuggestions } from "@/components/vehicles/VehicleIdentitySuggestions";
import { useVehicleIdentityInputs } from "@/services/hooks/vehicleIdentityInputs";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Battery,
  Car,
  MapPin,
  Zap,
  Loader2,
  Clock,
  History,
  CheckCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  useRecognizeCarByVIN,
  useRecognizeCarByModel,
  useCarRecognitionHistory,
} from "@/services/hooks";
import type {
  CarRecognitionResponse,
  CarRecognitionHistory,
} from "@/services/api/modules/carRecognition";
import { formatDateTime } from "@/utils/formatting";
import { CONNECTOR_TYPES_ARRAY } from "@/constants/charging";
import { useVehicleSpecificationLookup } from "@/services/hooks/vehicleSpecifications";
import { useAuth } from "@/context/AuthContext";
import type { VehicleSpecificationCandidate } from "@/services/api/modules/vehicleSpecifications";

const vinSchema = z.object({
  vin: z
    .string()
    .min(17, "VIN must be 17 characters")
    .max(17, "VIN must be 17 characters")
    .toUpperCase(),
});

const modelSchema = z.object({
  trim: z.string().trim().max(120).optional(),
  make: z.string().min(1, "Make is required"),
  model: z.string().min(1, "Model is required"),
  year: z
    .number()
    .min(1990, "Year must be 1990 or later")
    .max(new Date().getFullYear() + 1, "Invalid year"),
});

type VinFormData = z.infer<typeof vinSchema>;
type ModelFormData = z.infer<typeof modelSchema>;

function formatCatalogueValue(value: unknown, unit?: string): string {
  return typeof value === "number" || typeof value === "string"
    ? `${value}${unit ? ` ${unit}` : ""}`
    : "Not provided";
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

export default function AiCarRecognitionPage() {
  const { user } = useAuth();
  const [carInfo, setCarInfo] = useState<CarRecognitionResponse | null>(null);
  const [selectedCatalogueVariantId, setSelectedCatalogueVariantId] = useState("");
  const specificationLookupParams = useMemo(
    () => carInfo ? {
      make: carInfo.make,
      model: carInfo.model,
      year: carInfo.year,
      ...(carInfo.trim ? { trim: carInfo.trim } : {}),
    } : null,
    [carInfo]
  );
  const specificationLookup = useVehicleSpecificationLookup(specificationLookupParams);
  const selectedCatalogueVariant = specificationLookup.data?.candidates.find(
    (candidate) => candidate.id === selectedCatalogueVariantId
  );

  // React Query hooks
  const recognitionHistoryQuery = useCarRecognitionHistory(user?.userId ?? "", {
    limit: 20,
    offset: 0,
  });
  const recognizeByVINMutation = useRecognizeCarByVIN();
  const recognizeByModelMutation = useRecognizeCarByModel();

  const vinForm = useForm<VinFormData>({
    resolver: zodResolver(vinSchema),
  });

  const modelForm = useForm<ModelFormData>({
    resolver: zodResolver(modelSchema),
  });
  const identityInputs = useVehicleIdentityInputs({ make: modelForm.watch("make") ?? "", model: modelForm.watch("model") ?? "", year: Number.isFinite(modelForm.watch("year")) ? String(modelForm.watch("year")) : "", trim: modelForm.watch("trim") ?? "" }, (field, value) => {
    if (field === "year") modelForm.setValue("year", value ? Number(value) : NaN);
    else modelForm.setValue(field, value);
  });

  // Derived state from queries
  const recognitionHistory = recognitionHistoryQuery.data?.recognitions || [];
  const loadingHistory = recognitionHistoryQuery.isLoading;
  const historyError = recognitionHistoryQuery.error
    ? String(recognitionHistoryQuery.error)
    : null;

  // Loading states from mutations
  const loading =
    recognizeByVINMutation.isPending || recognizeByModelMutation.isPending;

  const handleVinSubmit = async (data: VinFormData) => {
    try {
      const result = await recognizeByVINMutation.mutateAsync({
        vin: data.vin,
      });
      setCarInfo(result);
      setSelectedCatalogueVariantId("");
      void recognitionHistoryQuery.refetch();
    } catch {
      setCarInfo(null);
    }
  };

  const handleModelSubmit = async (data: ModelFormData) => {
    try {
      const result = await recognizeByModelMutation.mutateAsync({
        make: data.make,
        model: data.model,
        year: data.year,
      });
      setCarInfo(result);
      setSelectedCatalogueVariantId("");
      void recognitionHistoryQuery.refetch();
    } catch {
      setCarInfo(null);
    }
  };

  const handleSelectRecognition = (recognition: CarRecognitionHistory) => {
    setCarInfo(recognition);
    setSelectedCatalogueVariantId("");
  };

  return (
    <div className="min-h-full bg-ev-surface">
      {/* Header */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <div className="flex items-center space-x-3">
            <Car className="size-6 text-ev-green" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-ev-navy">
              Car Recognition
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Identify your electric vehicle specifications
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] xl:gap-7">
          {/* Recognition Form */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-label="Vehicle recognition lookup">
            <Tabs defaultValue="vin" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-gray-50">
                <TabsTrigger
                  value="vin"
                  className="data-[state=active]:bg-white"
                >
                  VIN
                </TabsTrigger>
                <TabsTrigger
                  value="model"
                  className="data-[state=active]:bg-white"
                >
                  Model
                </TabsTrigger>
              </TabsList>

              <TabsContent value="vin" className="mt-6">
                <form
                  onSubmit={vinForm.handleSubmit(handleVinSubmit)}
                  className="space-y-6"
                >
                  <div>
                    <Label
                      htmlFor="vin"
                      className="text-sm font-medium text-gray-700"
                    >
                      Vehicle Identification Number
                    </Label>
                    <Input
                      id="vin"
                      placeholder="Enter 17-character VIN"
                      className="mt-2 border-gray-200 focus:border-gray-400"
                      {...vinForm.register("vin")}
                      disabled={loading}
                    />
                    {vinForm.formState.errors.vin && (
                      <p className="text-sm text-red-500 mt-1">
                        {vinForm.formState.errors.vin.message}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      VIN is typically found on the driver's side dashboard
                    </p>
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-ev-green text-white hover:bg-green-700"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Recognizing...
                      </>
                    ) : (
                      "Recognize Vehicle"
                    )}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="model" className="mt-6">
                <VehicleIdentitySuggestions prefix="recognition" controller={identityInputs} />
                <form
                  onSubmit={modelForm.handleSubmit(handleModelSubmit)}
                  className="space-y-6"
                >
                  <div>
                    <Label
                      htmlFor="make"
                      className="text-sm font-medium text-gray-700"
                    >
                      Make
                    </Label>
                    <Input
                      id="make"
                      list="recognition-makes"
                      placeholder="e.g., Tesla, BMW, Nissan"
                      className="mt-2 border-gray-200 focus:border-gray-400"
                      {...modelForm.register("make")}
                      {...identityInputs.input("make", modelForm.register("make"))}
                      disabled={loading}
                    />
                    {modelForm.formState.errors.make && (
                      <p className="text-sm text-red-500 mt-1">
                        {modelForm.formState.errors.make.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label
                      htmlFor="model"
                      className="text-sm font-medium text-gray-700"
                    >
                      Model
                    </Label>
                    <Input
                      id="model"
                      list="recognition-models"
                      placeholder="e.g., Model 3, i3, Leaf"
                      className="mt-2 border-gray-200 focus:border-gray-400"
                      {...modelForm.register("model")}
                      {...identityInputs.input("model", modelForm.register("model"))}
                      disabled={loading}
                    />
                    {modelForm.formState.errors.model && (
                      <p className="text-sm text-red-500 mt-1">
                        {modelForm.formState.errors.model.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label
                      htmlFor="year"
                      className="text-sm font-medium text-gray-700"
                    >
                      Year
                    </Label>
                    <Input
                      id="year"
                      list="recognition-years"
                      type="number"
                      placeholder="2023"
                      className="mt-2 border-gray-200 focus:border-gray-400"
                      {...modelForm.register("year", { valueAsNumber: true })}
                      {...identityInputs.input("year", modelForm.register("year", { valueAsNumber: true }))}
                      disabled={loading}
                    />
                    {modelForm.formState.errors.year && (
                      <p className="text-sm text-red-500 mt-1">
                        {modelForm.formState.errors.year.message}
                      </p>
                    )}
                  </div>

                  <div><Label htmlFor="recognition-trim">Trim (optional)</Label><Input id="recognition-trim" list="recognition-trims" {...modelForm.register("trim")} {...identityInputs.input("trim", modelForm.register("trim"))} disabled={loading} /></div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-ev-green text-white hover:bg-green-700"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Recognizing...
                      </>
                    ) : (
                      "Recognize Vehicle"
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            {carInfo && (
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-600 font-medium">
                  Vehicle Recognized
                </p>
              </div>
            )}
          </section>

          {/* Vehicle Information */}
          <section className="min-h-[420px] rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-label="Recognition result">
            {carInfo ? (
              <div className="space-y-6">
                {/* Car Image */}
                {(
                  <VehicleImage
                    identity={carInfo}
                candidates={vehicleImageCandidates(carInfo, carInfo.imageUrl)}
                    className="relative aspect-[16/9] w-full rounded-2xl bg-[radial-gradient(ellipse_at_52%_56%,#e5efeb_0%,#f1f5f3_58%,#f8faf9_100%)] sm:rounded-3xl"
                    imageClassName="absolute inset-0 size-full object-cover object-[center_52%]"
                    imageFit="cover"
                    captionClassName="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101820]/90 via-[#101820]/30 to-transparent px-4 pb-3 pt-12 text-left text-xs font-medium text-white sm:px-5 sm:pb-4"
                    emptyTitle="Recognition image unavailable"
                    emptyDescription="Vehicle details remain available below."
                  />
                )}

                {/* Basic Info */}
                <div>
                  <h3 className="text-xl font-light text-gray-900 mb-1">
                    {carInfo.year} {carInfo.make} {carInfo.model}
                  </h3>
                  {carInfo.trim && (
                    <p className="text-sm text-gray-500">
                      Trim: {carInfo.trim}
                    </p>
                  )}
                  {carInfo.vin && (
                    <p className="text-sm text-gray-500 mt-1">
                      VIN: {carInfo.vin}
                    </p>
                  )}
                </div>

                {/* Specifications */}
                <div className="space-y-4">
                  {carInfo.charging?.capacityKWh != null && (
                    <div className="flex items-center justify-between py-3 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <Battery className="h-5 w-5 text-gray-400" />
                        <span className="text-sm font-medium text-gray-700">
                          Capacity (type unspecified)
                        </span>
                      </div>
                      <span className="text-sm text-gray-900">
                        {carInfo.charging.capacityKWh} kWh
                      </span>
                    </div>
                  )}

                  {(carInfo.charging?.dcMaxKw != null || carInfo.charging?.acMaxKw != null) && (
                    <div className="flex items-center justify-between py-3 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <Zap className="h-5 w-5 text-gray-400" />
                        <span className="text-sm font-medium text-gray-700">
                          Maximum charging power
                        </span>
                      </div>
                      <span className="text-sm text-gray-900">
                        {carInfo.charging?.dcMaxKw != null ? `DC: ${carInfo.charging.dcMaxKw} kW` : null}
                        {carInfo.charging?.dcMaxKw != null && carInfo.charging?.acMaxKw != null ? " / " : null}
                        {carInfo.charging?.acMaxKw != null ? `AC: ${carInfo.charging.acMaxKw} kW` : null}
                      </span>
                    </div>
                  )}

                  {carInfo.charging?.chargePortLocation && (
                    <div className="flex items-center justify-between py-3 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <MapPin className="h-5 w-5 text-gray-400" />
                        <span className="text-sm font-medium text-gray-700">
                          Charge Port Location
                        </span>
                      </div>
                      <span className="text-sm text-gray-900">
                        {carInfo.charging.chargePortLocation}
                      </span>
                    </div>
                  )}

                  {carInfo.bodyStyle && (
                    <div className="flex items-center justify-between py-3 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <Car className="h-5 w-5 text-gray-400" />
                        <span className="text-sm font-medium text-gray-700">
                          Body Style
                        </span>
                      </div>
                      <span className="text-sm text-gray-900">
                        {carInfo.bodyStyle}
                      </span>
                    </div>
                  )}

                  {carInfo.drivetrain && (
                    <div className="flex items-center justify-between py-3">
                      <div className="flex items-center space-x-3">
                        <Car className="h-5 w-5 text-gray-400" />
                        <span className="text-sm font-medium text-gray-700">
                          Drivetrain
                        </span>
                      </div>
                      <span className="text-sm text-gray-900">
                        {carInfo.drivetrain}
                      </span>
                    </div>
                  )}
                </div>

                {/* Compatible Connectors */}
                {carInfo.connectorTypes &&
                  carInfo.connectorTypes.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-3">
                        Compatible Connectors
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {CONNECTOR_TYPES_ARRAY.map((connector) => {
                          const isCompatible =
                            carInfo.connectorTypes?.includes(connector);
                          return (
                            <span
                              key={connector}
                              className={`px-3 py-1 text-xs rounded-full border ${
                                isCompatible
                                  ? "bg-gray-900 text-white border-gray-900"
                                  : "bg-white text-gray-400 border-gray-200"
                              }`}
                            >
                              {connector}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <section className="rounded-xl border border-slate-200 bg-slate-50 p-4" aria-labelledby="recognition-catalogue-title">
                    <h4 id="recognition-catalogue-title" className="font-semibold text-ev-navy">Vehicle configuration</h4>
                    {specificationLookup.isLoading ? (
                      <p className="mt-2 text-sm text-slate-600" role="status">Checking available configurations…</p>
                    ) : specificationLookup.isError ? (
                      <div className="mt-2 text-sm text-amber-900" role="alert">
                        <p>Vehicle specifications could not be loaded.</p>
                        <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => void specificationLookup.refetch()} disabled={specificationLookup.isFetching}>Retry</Button>
                      </div>
                    ) : specificationLookup.data?.candidates.length ? (
                      <>
                        <Label htmlFor="recognition-catalogue-variant" className="mt-3 block">Choose an optional configuration</Label>
                        <select id="recognition-catalogue-variant" value={selectedCatalogueVariantId} onChange={(event) => setSelectedCatalogueVariantId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
                        <option value="">Continue without selecting one</option>
                          {specificationLookup.data.candidates.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>{[candidate.identity.year, candidate.identity.make, candidate.identity.model, candidateLabel(candidate)].filter(Boolean).join(" ")}</option>
                          ))}
                        </select>
                        {selectedCatalogueVariant && (
                          <div className="mt-3 rounded-lg bg-white p-3" aria-live="polite">
                          <p className="text-xs text-slate-600">{candidateLabel(selectedCatalogueVariant)}</p>
                          {!selectedCatalogueVariant.identity.trim && <p className="text-xs text-slate-600">Exact trim details are not available.</p>}
                            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                              <div><dt className="text-xs text-slate-500">Gross capacity</dt><dd className="text-sm font-medium">{formatCatalogueValue(selectedCatalogueVariant.specifications.batteryCapacityGrossKWh, "kWh")}</dd></div>
                              <div><dt className="text-xs text-slate-500">Usable capacity</dt><dd className="text-sm font-medium">{formatCatalogueValue(selectedCatalogueVariant.specifications.batteryCapacityUsableKWh, "kWh")}</dd></div>
                              <div><dt className="text-xs text-slate-500">Capacity (type unspecified)</dt><dd className="text-sm font-medium">{formatCatalogueValue(selectedCatalogueVariant.specifications.batteryCapacityKWh, "kWh")}</dd></div>
                              <div><dt className="text-xs text-slate-500">Maximum AC charging</dt><dd className="text-sm font-medium">{formatCatalogueValue(selectedCatalogueVariant.specifications.maxAcChargingPowerKw, "kW")}</dd></div>
                              <div><dt className="text-xs text-slate-500">Maximum DC charging</dt><dd className="text-sm font-medium">{formatCatalogueValue(selectedCatalogueVariant.specifications.maxDcChargingPowerKw, "kW")}</dd></div>
                              <div><dt className="text-xs text-slate-500">Connectors</dt><dd className="text-sm font-medium">{selectedCatalogueVariant.connectors.length ? selectedCatalogueVariant.connectors.map((connector) => connector.originalLabel).join(", ") : "Not provided"}</dd></div>
                            </dl>
                          </div>
                        )}
                        {specificationLookup.data.stale && <p className="mt-2 text-xs text-amber-800">These configuration details may not reflect the latest information.</p>}
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-slate-600">No additional configurations are available.</p>
                    )}
                  </section>

              </div>
            ) : (
              <div className="text-center py-16">
                <Car className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500 font-light">
                  Enter your vehicle information to get started
                </p>
                <p className="text-sm text-gray-400 mt-2">
                  Available vehicle details will appear here
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Recognition History Section */}
        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="recognition-history-title">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <History className="h-5 w-5 text-gray-400" />
              <h2 id="recognition-history-title" className="text-lg font-bold text-ev-navy">
                Recent recognitions
              </h2>
            </div>
            <Button
              variant="outline"
              onClick={() => recognitionHistoryQuery.refetch()}
              disabled={loadingHistory}
              className="text-sm"
            >
              {loadingHistory ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Loading...
                </>
              ) : (
                "Refresh"
              )}
            </Button>
          </div>

          {historyError && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{historyError}</p>
            </div>
          )}

          {loadingHistory ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin text-gray-400" />
              <p className="text-sm text-gray-500">Loading history...</p>
            </div>
          ) : recognitionHistory.length === 0 ? (
            <div className="text-center py-12 border border-gray-200 rounded-lg bg-gray-50">
              <History className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500 font-light">
                No recognition history yet
              </p>
              <p className="text-sm text-gray-400 mt-2">
                Your recognized vehicles will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <a className="text-xs underline" href={imageBackendUrl("/vehicle-image-credits")} target="_blank" rel="noreferrer">Model image credits</a>
              {recognitionHistory.map((recognition) => {
                const isSelected =
                  carInfo?.vin === recognition.vin &&
                  carInfo?.make === recognition.make &&
                  carInfo?.model === recognition.model &&
                  carInfo?.year === recognition.year;

                return (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    key={recognition.id}
                    onClick={() => handleSelectRecognition(recognition)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleSelectRecognition(recognition);
                      }
                    }}
                    className={`w-full p-4 border rounded-lg text-left cursor-pointer transition-all ${
                      isSelected
                        ? "border-gray-900 bg-gray-50"
                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="font-semibold text-gray-900">
                            {recognition.year} {recognition.make}{" "}
                            {recognition.model}
                          </h4>
                          {isSelected && (
                            <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                          )}
                          {recognition.method && (
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${
                                recognition.method === "vin"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-purple-50 text-purple-700 border-purple-200"
                              }`}
                            >
                              {recognition.method.toUpperCase()}
                            </span>
                          )}
                        </div>
                        {recognition.trim && (
                          <p className="text-sm text-gray-600 mb-1">
                            {recognition.trim}
                          </p>
                        )}
                        {recognition.vin && (
                          <p className="text-xs text-gray-500 mb-2 font-mono">
                            VIN: {recognition.vin}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            <span>{formatDateTime(recognition.createdAt)}</span>
                          </div>
                          {recognition.charging?.capacityKWh && (
                            <div className="flex items-center gap-1">
                              <Battery className="h-3.5 w-3.5" />
                              <span>
                                {recognition.charging.capacityKWh} kWh
                              </span>
                            </div>
                          )}
                          {recognition.charging?.dcMaxKw && (
                            <div className="flex items-center gap-1">
                              <Zap className="h-3.5 w-3.5" />
                              <span>{recognition.charging.dcMaxKw} kW DC</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <span className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">
                              {recognition.identificationSource === "catalogue" ? "Catalogue" : recognition.identificationSource === "nhtsa-vpic" ? "VIN registry" : `${(recognition.confidence * 100).toFixed(0)}%`}
                            </span>
                          </div>
                        </div>
                      </div>
                      {(
                        <VehicleImage
                          identity={recognition}
                candidates={vehicleImageCandidates(recognition, recognition.imageUrl)}
                          className="relative ml-4 size-20 shrink-0 rounded-xl bg-slate-950 sm:size-24"
                          imageClassName="absolute inset-0 size-full object-cover"
                          imageFit="cover"
                          captionClassName=""
                          showCaption={false}
                          emptyTitle="Image unavailable"
                          emptyDescription=""
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
