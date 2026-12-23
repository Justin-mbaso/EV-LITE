import { VehicleThumbnail } from "@/components/vehicles/VehicleThumbnail";
import { imageBackendUrl } from "@/services/api/modules/vehicleImages";
import { vehicleReferenceImage, vehicleImageCandidates } from "@/utils/vehicleImages";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { VehicleIdentitySuggestions } from "@/components/vehicles/VehicleIdentitySuggestions";
import { useVehicleIdentityInputs } from "@/services/hooks/vehicleIdentityInputs";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { useVehicleCreationState } from "@/services/hooks/vehicles";
import { Feedback } from "@/components/ui/feedback";
import { SavedVehiclePicker } from "@/components/vehicles/SavedVehiclePicker";
import { useSelectVehicle, useSavedVehicles } from "@/services/hooks/vehicles";
import { vehicleSavePending, markVehicleSavePending, clearVehicleSavePending } from "@/utils/vehicleSaveHint";

import { Button } from "@/components/ui/button";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/lib/utils";
import {
  type CarRecognitionResponse,
} from "@/services/api/modules/carRecognition";
import {
  lookupVehicleSpecifications,
  type VehicleSpecificationCandidate,
  type VehicleSpecificationLookupResponse,
} from "@/services/api/modules/vehicleSpecifications";
import {
  VEHICLE_CONNECTOR_TYPES,
  type CreateVehicleProfilePayload,
  type VehicleConnectorType,
  type VehicleProfile,
  resumeVehicleCreation,
} from "@/services/api/modules/vehicles";
import { normalizeVehicleConnector } from "@/utils/connectors";
import {
  useCreatePrimaryVehicle,
  usePrimaryVehicle,
  useRecognizeCarByModel,
  useRecognizeCarByVIN,
} from "@/services/hooks";

type RecognitionMode = "vin" | "model";
type PageStep = "lookup" | "review";

type ReviewValues = {
  make: string;
  model: string;
  year: string;
  trim: string;
  vin: string;
  batteryCapacityKWh: string;
  batteryCapacityUsableKWh: string;
  batteryCapacityGrossKWh: string;
  maxAcChargingPowerKw: string;
  maxDcChargingPowerKw: string;
  supportedConnectorTypes: VehicleConnectorType[];
};

type CreateAttempt = {
  idempotencyKey: string;
  payload: CreateVehicleProfilePayload;
};

type ApiErrorShape = {
  response?: {
    status?: number;
    data?: { error?: unknown };
  };
};

const emptyReviewValues: ReviewValues = {
  make: "",
  model: "",
  year: "",
  trim: "",
  vin: "",
  batteryCapacityKWh: "",
  batteryCapacityUsableKWh: "",
  batteryCapacityGrossKWh: "",
  maxAcChargingPowerKw: "",
  maxDcChargingPowerKw: "",
  supportedConnectorTypes: [],
};

const currentYear = new Date().getFullYear();
const onboardingSteps = [
  { label: "Identify", detail: "Find your vehicle" },
  { label: "Confirm", detail: "Review your information" },
] as const;
const optionalVehicleVinSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .trim()
    .toUpperCase()
    .min(11)
    .max(17)
    .regex(/^[A-HJ-NPR-Z0-9]+$/)
    .optional()
);

const reviewSchema = z
  .object({
    make: z.string().trim().min(1, "Enter a make").max(100),
    model: z.string().trim().min(1, "Enter a model").max(100),
    year: z.number().int().min(1886).max(currentYear + 1),
    trim: z.string().trim().min(1).max(100).optional(),
    vin: optionalVehicleVinSchema,
    batteryCapacityKWh: z.number().finite().positive().max(2000).optional(),
    batteryCapacityUsableKWh: z.number().finite().positive().max(2000).optional(),
    batteryCapacityGrossKWh: z.number().finite().positive().max(2000).optional(),
    maxAcChargingPowerKw: z.number().finite().positive().max(1000).optional(),
    maxDcChargingPowerKw: z.number().finite().positive().max(1000).optional(),
    supportedConnectorTypes: z
      .array(z.enum(VEHICLE_CONNECTOR_TYPES))
      .max(VEHICLE_CONNECTOR_TYPES.length)
      .refine((values) => new Set(values).size === values.length),
  })
  .superRefine((values, context) => {
    if (
      values.batteryCapacityUsableKWh !== undefined &&
      values.batteryCapacityGrossKWh !== undefined &&
      values.batteryCapacityUsableKWh > values.batteryCapacityGrossKWh
    ) {
      context.addIssue({
        code: "custom",
        path: ["batteryCapacityUsableKWh"],
        message: "Usable capacity cannot exceed gross capacity",
      });
    }
  });

function apiErrorMessage(error: unknown): string {
  const responseError = (error as ApiErrorShape | null)?.response?.data?.error;
  return typeof responseError === "string" && responseError.trim()
    ? responseError
    : getErrorMessage(error);
}

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  return Number(value);
}

function toReviewValues(result: CarRecognitionResponse): ReviewValues {
  const acceptedConnectors = (result.connectorTypes ?? []).flatMap((connector) => {
    const normalized = normalizeVehicleConnector(connector);
    return normalized ? [normalized] : [];
  });
  const uniqueConnectors = [...new Set(acceptedConnectors)];

  return {
    make: result.make ?? "",
    model: result.model ?? "",
    year: result.year == null ? "" : String(result.year),
    trim: result.trim ?? "",
    vin: result.vin ?? "",
    batteryCapacityKWh:
      result.charging?.capacityKWh == null
        ? ""
        : String(result.charging.capacityKWh),
    batteryCapacityUsableKWh: "",
    batteryCapacityGrossKWh: "",
    maxAcChargingPowerKw:
      result.charging?.acMaxKw == null ? "" : String(result.charging.acMaxKw),
    maxDcChargingPowerKw:
      result.charging?.dcMaxKw == null ? "" : String(result.charging.dcMaxKw),
    supportedConnectorTypes: uniqueConnectors,
  };
}

function buildPayload(values: ReviewValues):
  | { payload: CreateVehicleProfilePayload }
  | { error: string } {
  const parsed = reviewSchema.safeParse({
    make: values.make,
    model: values.model,
    year: Number(values.year),
    trim: values.trim.trim() || undefined,
    vin: values.vin.trim(),
    batteryCapacityKWh: optionalNumber(values.batteryCapacityKWh),
    batteryCapacityUsableKWh: optionalNumber(
      values.batteryCapacityUsableKWh
    ),
    batteryCapacityGrossKWh: optionalNumber(
      values.batteryCapacityGrossKWh
    ),
    maxAcChargingPowerKw: optionalNumber(values.maxAcChargingPowerKw),
    maxDcChargingPowerKw: optionalNumber(values.maxDcChargingPowerKw),
    supportedConnectorTypes: values.supportedConnectorTypes,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Review the vehicle details" };
  }

  const {
    supportedConnectorTypes,
    ...details
  } = parsed.data;

  return {
    payload: {
      ...details,
      ...(supportedConnectorTypes.length > 0
        ? { supportedConnectorTypes }
        : {}),
      confirmed: true,
    },
  };
}

function recognizedConnectorWarning(result: CarRecognitionResponse): boolean {
  return (result.connectorTypes ?? []).some((connector) =>
    normalizeVehicleConnector(connector) === null
  );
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

export default function VehicleOnboardingPage() {
  const navigate = useNavigate();
  const [searchParams]=useSearchParams();
  const additional=searchParams.get("add")==="1";
  const { user, logout } = useAuth();
  const userId = user?.userId ?? "";
  const primaryVehicleQuery = usePrimaryVehicle(userId);
  const { refetch: refetchPrimaryVehicle } = primaryVehicleQuery;
  const creationState = useVehicleCreationState(userId, !additional && primaryVehicleQuery.isSuccess && !primaryVehicleQuery.data);
  const selectVehicleMutation=useSelectVehicle(userId);
  const [pickerOpen,setPickerOpen]=useState(false);
  const [recoveringAddition,setRecoveringAddition]=useState(()=>additional&&vehicleSavePending(userId));
  const recoveryVehicles=useSavedVehicles(userId,recoveringAddition);
  const [newEntryAcknowledged,setNewEntryAcknowledged]=useState(false);
  const [savedAdditional,setSavedAdditional]=useState<VehicleProfile|null>(null);
  const saveLock=useRef(false);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
  const createVehicleMutation = useCreatePrimaryVehicle(userId);
  const recognizeVinMutation = useRecognizeCarByVIN();
  const recognizeModelMutation = useRecognizeCarByModel();
  const recognitionInFlightRef = useRef(false);
  const recognitionPending =
    recognizeVinMutation.isPending || recognizeModelMutation.isPending;

  const [step, setStep] = useState<PageStep>("lookup");
  const [recognitionMode, setRecognitionMode] = useState<RecognitionMode>("vin");
  const [vin, setVin] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [trim, setTrim] = useState("");
  const identityInputs = useVehicleIdentityInputs({ make, model, year, trim }, (field, value) => ({ make: setMake, model: setModel, year: setYear, trim: setTrim })[field](value));
  const [recognition, setRecognition] = useState<CarRecognitionResponse | null>(
    null
  );
  const [catalogueLookup, setCatalogueLookup] =
    useState<VehicleSpecificationLookupResponse | null>(null);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [selectedCatalogueVariantId, setSelectedCatalogueVariantId] =
    useState("");
  const [reviewValues, setReviewValues] =
    useState<ReviewValues>(emptyReviewValues);
  const [reviewed, setReviewed] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resuming, setResuming] = useState(false);
  const [attempt, setAttempt] = useState<CreateAttempt | null>(null);
  const [attemptStatus, setAttemptStatus] = useState<
    "ready" | "ambiguous" | "conflict"
  >("ready");

  useEffect(() => {
    if (!additional && primaryVehicleQuery.isSuccess && primaryVehicleQuery.data) {
      navigate("/dashboard/home", { replace: true });
    }
  }, [additional, navigate, primaryVehicleQuery.data, primaryVehicleQuery.isSuccess]);

  useEffect(() => {
    if (creationState.data?.vehicle) void refetchPrimaryVehicle();
  }, [creationState.data?.vehicle, refetchPrimaryVehicle]);

  const connectorWarning = useMemo(
    () => (recognition ? recognizedConnectorWarning(recognition) : false),
    [recognition]
  );

  const updateReviewValue = <K extends keyof ReviewValues>(
    key: K,
    value: ReviewValues[K]
  ) => {
    setReviewValues((current) => ({ ...current, [key]: value }));
    setReviewed(false);
    setReviewError(null);
  };

  const lookupCatalogue = async (result: CarRecognitionResponse) => {
    setCatalogueLookup(null);
    setSelectedCatalogueVariantId("");
    setCatalogueError(null);
    setCatalogueLoading(true);
    try {
      const lookup = await lookupVehicleSpecifications({
        make: result.make,
        model: result.model,
        year: result.year,
      });
      setCatalogueLookup(lookup);
    } catch {
      setCatalogueError("Configuration options are temporarily unavailable.");
    } finally {
      setCatalogueLoading(false);
    }
  };

  const handleVinRecognition = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (recognitionInFlightRef.current) return;
    const cleanVin = vin.trim().toUpperCase();
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
      setReviewError("Enter a valid 17-character VIN");
      return;
    }

    setReviewError(null);
    recognitionInFlightRef.current = true;
    try {
      const result = await recognizeVinMutation.mutateAsync({ vin: cleanVin });
      setRecognition(result);
      setReviewValues(toReviewValues(result));
      setReviewed(false);
      setReviewError(null);
      setStep("review");
      void lookupCatalogue(result);
    } catch {
      // The existing recognition hook reports failures through the app notification system.
    } finally {
      recognitionInFlightRef.current = false;
    }
  };

  const handleModelRecognition = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (recognitionInFlightRef.current) return;
    const parsedYear = Number(year);
    if (
      !make.trim() ||
      !model.trim() ||
      !Number.isInteger(parsedYear) ||
      parsedYear < 1990 ||
      parsedYear > currentYear + 1
    ) {
      setReviewError(`Enter a make, model, and year from 1990 to ${currentYear + 1}`);
      return;
    }

    setReviewError(null);
    recognitionInFlightRef.current = true;
    try {
      const result = await recognizeModelMutation.mutateAsync({
        make: make.trim(),
        model: model.trim(),
        year: parsedYear,
        ...(trim.trim() ? { trim: trim.trim() } : {}),
      });
      setRecognition(result);
      setReviewValues(toReviewValues(result));
      setReviewed(false);
      setReviewError(null);
      setStep("review");
      void lookupCatalogue(result);
    } catch {
      // The existing recognition hook reports failures through the app notification system.
    } finally {
      recognitionInFlightRef.current = false;
    }
  };

  const finishCreateAttempt = async (createAttempt: CreateAttempt) => {
    if(saveLock.current)return;
    saveLock.current=true;
    setSaveError(null);
    let created=savedAdditional;
    try {
      if(!created)created=await createVehicleMutation.mutateAsync({
        payload: createAttempt.payload,
        idempotencyKey: createAttempt.idempotencyKey,
        additional,
      });
      if(additional){
        setSavedAdditional(created);
        await selectVehicleMutation.mutateAsync({vehicleId:created.id,expectedSelectedVehicleId:primaryVehicleQuery.data?.id??null});
        clearVehicleSavePending(userId);
      }
      // The profile gate can already have completed the initial redirect. A late
      // mutation callback must not redirect someone who has left this page.
      if(mounted.current)navigate(additional?"/dashboard/vehicle":"/dashboard/home", { replace: true });
    } catch (error) {
      if(additional&&created){setSavedAdditional(created);setSaveError("Your vehicle is saved. Its selection could not be confirmed. Try selecting it again or check your saved vehicles.");setAttemptStatus("conflict");return;}
      const status = (error as ApiErrorShape | null)?.response?.status;
      setSaveError(apiErrorMessage(error));

      if (status === 409) {
        setAttemptStatus("conflict");
      } else if (status === undefined || status >= 500) {
        setAttemptStatus("ambiguous");
      } else {
        // Validation and authorization failures occur before a vehicle is reserved.
        setAttempt(null);
        setAttemptStatus("ready");
        if(additional)clearVehicleSavePending(userId);
      }
    } finally {saveLock.current=false;}
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if(saveLock.current)return;
    if (!reviewed) {
      setReviewError("Confirm that you reviewed these details before saving");
      return;
    }

    const result = buildPayload(reviewValues);
    if ("error" in result) {
      setReviewError(result.error);
      return;
    }

    let catalogueVariant: VehicleSpecificationCandidate | undefined;
    if (selectedCatalogueVariantId) {
      catalogueVariant = catalogueLookup?.candidates.find(
        (candidate) => candidate.id === selectedCatalogueVariantId
      );
      const normalized = (value: string) =>
        value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (
        !catalogueVariant ||
        normalized(catalogueVariant.identity.make) !== normalized(result.payload.make) ||
        normalized(catalogueVariant.identity.model) !== normalized(result.payload.model) ||
        catalogueVariant.identity.year !== result.payload.year
      ) {
        setReviewError(
          "The selected configuration no longer matches the vehicle details. Choose another option or clear the selection."
        );
        return;
      }
      result.payload.catalogueVariantId = selectedCatalogueVariantId;
    }

    setReviewError(null);
    const createAttempt: CreateAttempt = {
      idempotencyKey: crypto.randomUUID(),
      payload: result.payload,
    };
    setAttempt(createAttempt);
    if(additional)markVehicleSavePending(userId);
    setAttemptStatus("ready");
    await finishCreateAttempt(createAttempt);
  };

  const retryAttempt = async () => {
    if (attempt) await finishCreateAttempt(attempt);
  };

  const checkPrimaryProfileAgain = async () => {
    const result = await primaryVehicleQuery.refetch();
    if (result.isSuccess && result.data) {
      navigate("/dashboard/home", { replace: true });
    } else if (result.isSuccess && !result.data) {
      setSaveError(
        "No primary profile is currently linked. This does not resolve the previous save result. Retry the save to check that same operation with its original key and details."
      );
    } else if (result.isError) {
      setSaveError(apiErrorMessage(result.error));
    }
  };

  if (!userId) {
    return (
      <div className="mx-auto max-w-3xl p-6" role="alert">
        <p>Your account could not be verified. Please sign in again.</p>
        <Button className="mt-4" onClick={() => navigate("/auth/sign-in")}>
          Sign in
        </Button>
      </div>
    );
  }

  if (primaryVehicleQuery.isPending) {
    return (
      <div
        className="mx-auto flex min-h-64 max-w-3xl items-center justify-center gap-3 p-6 text-gray-600"
        role="status"
        aria-live="polite"
      >
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        Checking your vehicle profile…
      </div>
    );
  }

  if (primaryVehicleQuery.isError && !attempt) {
    return (
      <section className="mx-auto max-w-3xl space-y-5 p-6" aria-labelledby="vehicle-onboarding-title">
        <h1 id="vehicle-onboarding-title" className="text-2xl font-semibold text-gray-900">
          Vehicle profile
        </h1>
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950" role="alert">
          <p className="font-medium">We couldn’t check your primary vehicle.</p>
          <p className="mt-1 text-sm">{apiErrorMessage(primaryVehicleQuery.error)}</p>
          <p className="mt-2 text-sm">
            Retry the check to continue. A lookup error does not mean you have no vehicle profile.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => void primaryVehicleQuery.refetch()}
            disabled={primaryVehicleQuery.isFetching}
          >
            {primaryVehicleQuery.isFetching ? "Checking…" : "Retry profile check"}
          </Button>
        </div>
      </section>
    );
  }

  if(additional&&recoveringAddition)return <section className="vehicle-setup-recovery"><Feedback title="Check your saved vehicles">A previous save may have completed. Review your vehicles before starting another entry.</Feedback>{recoveryVehicles.isError?<Button onClick={()=>void recoveryVehicles.refetch()}>Try again</Button>:recoveryVehicles.isPending?<p role="status">Checking saved vehicles…</p>:<><ul>{recoveryVehicles.data.vehicles.map(vehicle=><li key={vehicle.id}>{vehicle.year} {vehicle.make} {vehicle.model}</li>)}</ul><Button onClick={()=>setPickerOpen(true)}>Choose saved vehicle</Button><label className="session-checkbox"><input type="checkbox" checked={newEntryAcknowledged} onChange={e=>setNewEntryAcknowledged(e.target.checked)}/>I checked my saved vehicles. This is a new vehicle entry.</label><Button variant="secondary" disabled={!newEntryAcknowledged} onClick={()=>{clearVehicleSavePending(userId);setRecoveringAddition(false)}}>Start new entry</Button></>}<Button variant="ghost" onClick={()=>navigate("/dashboard/vehicle")}>Back to Vehicle</Button><SavedVehiclePicker open={pickerOpen} onOpenChange={setPickerOpen} onSelected={()=>navigate("/dashboard/vehicle",{replace:true})}/></section>;
  if (!additional && !attempt && !primaryVehicleQuery.data && creationState.isPending) return <Feedback title="Checking your vehicle setup" busy branded />;
  if (!additional && !attempt && (creationState.isError || ["in-progress", "unresolved"].includes(creationState.data?.creationState ?? ""))) {
    return <section className="vehicle-setup-recovery"><Feedback title="Check your previous save" onRetry={() => {void primaryVehicleQuery.refetch();void creationState.refetch();}}>Your vehicle save has not been resolved. Continue that save instead of creating another profile.</Feedback>{saveError&&<p role="alert" className="action-error">{saveError}</p>}{!creationState.isError&&<Button disabled={resuming} onClick={()=>{setResuming(true);setSaveError(null);void resumeVehicleCreation().then(()=>primaryVehicleQuery.refetch()).catch(error=>setSaveError(apiErrorMessage(error))).finally(()=>setResuming(false))}}>{resuming?"Checking previous save…":"Continue previous save"}</Button>}<Button variant="ghost" disabled={resuming} onClick={() => void logout()}>Sign out</Button></section>;
  }
  const lookupImage = vehicleReferenceImage({ make, model, year: Number(year) });
  const reviewManualDetails = () => {
    const identity = { make: make.trim(), model: model.trim(), year: Number(year), ...(trim.trim() ? { trim: trim.trim() } : {}) };
    if (!identity.make || !identity.model || !Number.isInteger(identity.year) || identity.year < 1886 || identity.year > currentYear + 1) {setReviewError("Enter a make, model and valid year");return;}
    setRecognition(null);setReviewValues({...emptyReviewValues,make:identity.make,model:identity.model,year:String(identity.year),trim:identity.trim ?? ""});setReviewed(false);setReviewError(null);setSelectedCatalogueVariantId("");setCatalogueLookup(null);setStep("review");
    setCatalogueLoading(true);void lookupVehicleSpecifications(identity).then(setCatalogueLookup).catch(()=>setCatalogueError("Configurations are unavailable. You can confirm the details you entered.")).finally(()=>setCatalogueLoading(false));
  };
  return (
    <main className="vehicle-setup" aria-labelledby="vehicle-onboarding-title">
      <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-4">
      <Link
        to="/auth/sign-in"
        className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green"
        aria-label="EV-LITE home"
      >
        <BrandLogo decorative />
      </Link>
      <div className="flex flex-wrap gap-2">{additional&&<Button type="button" variant="ghost" size="sm" disabled={recognitionPending || createVehicleMutation.isPending || selectVehicleMutation.isPending} onClick={()=>navigate("/dashboard/vehicle")}>Back to Vehicle</Button>}<Button type="button" variant="ghost" size="sm" disabled={recognitionPending || createVehicleMutation.isPending || selectVehicleMutation.isPending} onClick={() => void logout()}>Sign out</Button></div>
      </div>
      <header className="space-y-2">
        <p className="text-sm font-semibold text-ev-green">{additional?"Your vehicles":"Required setup"}</p>
        <h1 id="vehicle-onboarding-title" className="text-2xl font-bold tracking-tight text-ev-navy sm:text-3xl">
          {additional?"Add another vehicle":"Add your electric vehicle"}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-slate-600">
          Identify your vehicle, then review and confirm its details.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Vehicle setup progress">
          <ol className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:grid-cols-1 lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            {onboardingSteps.map((progressStep, index) => {
              const activeIndex = step === "lookup" ? 0 : 1;
              const isCurrent = index === activeIndex;
              const isComplete = index < activeIndex;

              return (
                <li key={progressStep.label}>
                  <div
                    aria-current={isCurrent ? "step" : undefined}
                    className={`flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 lg:px-3 ${
                      isCurrent
                        ? "bg-emerald-50 text-emerald-900"
                        : isComplete
                          ? "text-emerald-800"
                          : "text-slate-500"
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        isCurrent || isComplete
                          ? "border-ev-green bg-ev-green text-white"
                          : "border-slate-300 bg-white text-slate-500"
                      }`}
                      aria-hidden="true"
                    >
                      {isComplete ? "✓" : index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold sm:text-sm">
                        {progressStep.label}
                      </span>
                      <span className="mt-0.5 hidden text-[11px] text-slate-500 sm:block">
                        {progressStep.detail}
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 space-y-5">

      {step === "lookup" && (
        <section className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[minmax(0,1fr)_280px]" aria-labelledby="vehicle-lookup-title">
          <div className="min-w-0">
          <div className="mb-5">
            <p className="text-sm font-semibold text-ev-green">Register vehicle</p>
            <h2 id="vehicle-lookup-title" className="mt-1 text-lg font-bold text-ev-navy">
              Find your vehicle
            </h2>
            <p className="mt-1 text-sm text-slate-600">Start with your VIN or enter the make, model and year.</p>
          </div>
          <Tabs
            value={recognitionMode}
            onValueChange={(value) => setRecognitionMode(value as RecognitionMode)}
          >
            <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl bg-slate-100">
              <TabsTrigger value="vin" disabled={recognitionPending}>VIN</TabsTrigger>
              <TabsTrigger value="model" disabled={recognitionPending}>Make and model</TabsTrigger>
            </TabsList>
            <TabsContent value="vin">
              <form className="mt-4 space-y-4" onSubmit={handleVinRecognition}>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-vin">Vehicle identification number (VIN)</Label>
                  <Input
                    id="onboarding-vin"
                    value={vin}
                    onChange={(event) => setVin(event.target.value.toUpperCase())}
                    autoComplete="off"
                    maxLength={17}
                    aria-describedby="onboarding-vin-help"
                    placeholder="Enter the 17-character VIN"
                    required
                  />
                  <p id="onboarding-vin-help" className="text-xs text-gray-500">
                    Enter the 17-character VIN shown on your vehicle or registration.
                  </p>
                </div>
                <Button type="submit" disabled={recognitionPending}>
                  {recognizeVinMutation.isPending ? "Looking up vehicle…" : "Look up by VIN"}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="model">
              <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleModelRecognition}>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-make">Make</Label>
                  <Input id="onboarding-make" list="onboarding-makes" {...identityInputs.input("make")} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-model">Model</Label>
                  <Input id="onboarding-model" list="onboarding-models" {...identityInputs.input("model")} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-year">Year</Label>
                  <Input
                    id="onboarding-year"
                    list="onboarding-years"
                    type="number"
                    min={1990}
                    max={currentYear + 1}
                    step={1}
                    {...identityInputs.input("year")}
                    required
                  />
                </div>
                <div className="space-y-2"><Label htmlFor="onboarding-trim">Trim (optional)</Label><Input id="onboarding-trim" list="onboarding-trims" {...identityInputs.input("trim")} /></div>
                <VehicleIdentitySuggestions prefix="onboarding" controller={identityInputs} />
                <div className="flex flex-wrap items-end gap-2">
                  <Button type="submit" disabled={recognitionPending}>
                    {recognizeModelMutation.isPending ? "Looking up vehicle…" : "Look up by model"}
                  </Button>
                  <Button type="button" variant="secondary" disabled={recognitionPending} onClick={reviewManualDetails}>Review entered details</Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
          {reviewError && (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {reviewError}
            </p>
          )}
          </div>
          <aside className="setup-automotive" aria-label="Vehicle profile information">
            <VehicleThumbnail identity={{ make, model, year: Number(year) }} discover={false} className="setup-automotive-image" />
            <a className="text-xs underline" href={imageBackendUrl("/vehicle-image-credits")} target="_blank" rel="noreferrer">Model image credits</a>
            <div className="setup-automotive-copy">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Your vehicle profile</p>
              <h3 className="mt-2 max-w-sm text-lg font-bold text-ev-navy">Review each detail before it is saved</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                <li>Confirm the vehicle identity</li>
                <li>Leave unknown specifications blank</li>
                <li>Choose only known connectors</li>
              </ul>
              <p className="mt-4 text-[11px] font-medium text-slate-500">{lookupImage ? "Model reference image · not trim verification" : "Your confirmed vehicle details"}</p>
              {lookupImage?.credit && <p className="mt-1 text-[11px] text-slate-500">{lookupImage.credit} · <a className="underline" href={lookupImage.licenseUrl} target="_blank" rel="noreferrer">{lookupImage.license}</a> · <a className="underline" href={lookupImage.sourceUrl} target="_blank" rel="noreferrer">Source</a></p>}
            </div>
          </aside>
        </section>
      )}

      {step === "review" && (
        <section className="space-y-5" aria-labelledby="vehicle-review-title">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ev-green">Review before saving</p>
                <h2 id="vehicle-review-title" className="mt-1 text-lg font-bold text-ev-navy">
                  Confirm your vehicle details
                </h2>
              </div>
              {!attempt && (
                <Button variant="ghost" onClick={() => setStep("lookup")}>
                  <ArrowLeft aria-hidden="true" /> Edit lookup
                </Button>
              )}
            </div>

            {recognition && (
              <VehicleImage
                identity={recognition}
                candidates={vehicleImageCandidates(recognition, recognition.imageUrl)}
                className="relative mb-5 aspect-[16/10] w-full rounded-2xl bg-[radial-gradient(ellipse_at_52%_52%,#e4eee9_0%,#eef4f1_54%,#f8faf9_100%)] sm:rounded-3xl"
                imageClassName="absolute inset-0 size-full object-cover object-[center_52%]"
                imageFit="cover"
                captionClassName="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101820]/90 via-[#101820]/30 to-transparent px-4 pb-3 pt-12 text-left text-xs font-medium text-white sm:px-5 sm:pb-4"
                emptyTitle="Recognition image unavailable"
                emptyDescription="The reviewed vehicle details remain available below."
              />
            )}

            <form className="space-y-5" onSubmit={handleCreate}>
              <fieldset disabled={Boolean(attempt) || createVehicleMutation.isPending} className="space-y-4">
                <legend className="sr-only">Editable vehicle profile fields</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="profile-make">Make</Label>
                    <Input id="profile-make" value={reviewValues.make} onChange={(event) => updateReviewValue("make", event.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-model">Model</Label>
                    <Input id="profile-model" value={reviewValues.model} onChange={(event) => updateReviewValue("model", event.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-year">Year</Label>
                    <Input id="profile-year" type="number" min={1886} max={currentYear + 1} step={1} value={reviewValues.year} onChange={(event) => updateReviewValue("year", event.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-trim">Trim <span className="font-normal text-gray-500">(optional)</span></Label>
                    <Input id="profile-trim" value={reviewValues.trim} onChange={(event) => updateReviewValue("trim", event.target.value)} maxLength={100} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="profile-vin">VIN <span className="font-normal text-gray-500">(optional)</span></Label>
                    <Input id="profile-vin" value={reviewValues.vin} onChange={(event) => updateReviewValue("vin", event.target.value.toUpperCase())} maxLength={17} autoComplete="off" />
                  </div>
                </div>

                <section className="rounded-xl border border-slate-200 bg-slate-50 p-4" aria-labelledby="catalogue-candidate-title">
                  <h3 id="catalogue-candidate-title" className="font-semibold text-ev-navy">Vehicle configuration</h3>
                  <p className="mt-1 text-sm text-slate-600">Choose an option only if it matches your vehicle. If you are unsure, leave it unselected and continue.</p>
                  {catalogueLoading ? (
                    <p className="mt-3 text-sm text-slate-600" role="status">Checking available configurations…</p>
                  ) : catalogueError ? (
                    <p className="mt-3 text-sm text-amber-800" role="alert">{catalogueError} You can continue with the vehicle details you reviewed.</p>
                  ) : catalogueLookup?.candidates.length ? (
                    <>
                      <Label htmlFor="catalogue-variant" className="mt-3 block">Select a matching configuration (optional)</Label>
                      <select
                        id="catalogue-variant"
                        value={selectedCatalogueVariantId}
                        onChange={(event) => {
                          const nextId = event.target.value;
                          setSelectedCatalogueVariantId(nextId);
                        }}
                        className="mt-2 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                          <option value="">Continue without selecting one</option>
                        {catalogueLookup.candidates.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                              {[candidate.identity.year, candidate.identity.make, candidate.identity.model, candidateLabel(candidate)].filter(Boolean).join(" ")}
                          </option>
                        ))}
                      </select>
                      {selectedCatalogueVariantId && (() => {
                        const candidate = catalogueLookup.candidates.find((item) => item.id === selectedCatalogueVariantId);
                        if (!candidate) return null;
                        const specs = candidate.specifications;
                        return (
                          <div className="mt-3 space-y-2 rounded-lg bg-white p-3 text-sm" aria-live="polite">
                            <p className="font-medium text-ev-navy">{candidateLabel(candidate)}</p>
                            {!candidate.identity.trim && !candidate.identity.batteryConfiguration && <p className="text-xs text-slate-600">Exact trim and battery details are not available.</p>}
                            <div className="grid gap-1 sm:grid-cols-2">
                              <CatalogueValue label="Gross battery capacity" value={specs.batteryCapacityGrossKWh} unit="kWh" />
                              <CatalogueValue label="Usable battery capacity" value={specs.batteryCapacityUsableKWh} unit="kWh" />
                              <CatalogueValue label="Capacity (type unspecified)" value={specs.batteryCapacityKWh} unit="kWh" />
                              <CatalogueValue label="Battery chemistry" value={specs.batteryChemistry} />
                              <CatalogueValue label="Maximum AC charging" value={specs.maxAcChargingPowerKw} unit="kW" />
                              <CatalogueValue label="Maximum DC charging" value={specs.maxDcChargingPowerKw} unit="kW" />
                            </div>
                          </div>
                        );
                      })()}
                      {catalogueLookup.stale && <p className="mt-2 text-xs text-amber-800" role="note">These configuration details may not reflect the latest information.</p>}
                    </>
                  ) : (
                    <p className="mt-3 text-sm text-slate-600">No additional configuration is available. You can continue with the vehicle details you reviewed.</p>
                  )}
                </section>

                <details className="border-t pt-4">
                  <summary className="font-semibold text-ev-navy">Charging specifications</summary>
                  <p className="mt-1 text-sm text-slate-600">Leave any detail blank if you do not know it.</p>
                  {recognition?.charging?.capacityKWh != null && (
                    <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-950" role="note">
                      This capacity is shown as type unspecified.
                    </p>
                  )}
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <NumberField label="Battery capacity (kWh; type unspecified)" id="profile-battery-unspecified" value={reviewValues.batteryCapacityKWh} onChange={(value) => updateReviewValue("batteryCapacityKWh", value)} />
                    <NumberField label="Usable battery capacity (kWh)" id="profile-battery-usable" value={reviewValues.batteryCapacityUsableKWh} onChange={(value) => updateReviewValue("batteryCapacityUsableKWh", value)} />
                    <NumberField label="Gross battery capacity (kWh)" id="profile-battery-gross" value={reviewValues.batteryCapacityGrossKWh} onChange={(value) => updateReviewValue("batteryCapacityGrossKWh", value)} />
                    <NumberField label="Maximum AC charging power (kW)" id="profile-max-ac" value={reviewValues.maxAcChargingPowerKw} onChange={(value) => updateReviewValue("maxAcChargingPowerKw", value)} />
                    <NumberField label="Maximum DC charging power (kW)" id="profile-max-dc" value={reviewValues.maxDcChargingPowerKw} onChange={(value) => updateReviewValue("maxDcChargingPowerKw", value)} />
                  </div>
                </details>

                <fieldset className="border-t pt-4">
                  <legend className="font-semibold text-ev-navy">Supported connector types</legend>
                  <p className="mt-1 text-sm text-slate-600">Select only the connectors you know your vehicle supports.</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {VEHICLE_CONNECTOR_TYPES.map((connector) => (
                      <label key={connector} className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={reviewValues.supportedConnectorTypes.includes(connector)}
                          onChange={(event) => {
                            const next = event.target.checked
                              ? [...reviewValues.supportedConnectorTypes, connector]
                              : reviewValues.supportedConnectorTypes.filter((value) => value !== connector);
                            updateReviewValue("supportedConnectorTypes", next);
                          }}
                          className="size-4 accent-green-700"
                        />
                        {connector}
                      </label>
                    ))}
                  </div>
                  {connectorWarning && (
                    <p className="mt-3 text-sm text-amber-800" role="note">
                      Some suggested connectors could not be confirmed and were left unselected.
                    </p>
                  )}
                </fieldset>
              </fieldset>

              <label className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-950">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(event) => setReviewed(event.target.checked)}
                  disabled={Boolean(attempt) || createVehicleMutation.isPending}
                  className="mt-0.5 size-4 accent-green-700"
                  required
                />
                <span>
                  {selectedCatalogueVariantId
                    ? "I confirm this configuration and the details describe my vehicle."
                    : "I reviewed these details and confirm they describe my vehicle."}
                </span>
              </label>

              {reviewError && <p className="text-sm text-red-700" role="alert">{reviewError}</p>}
              {saveError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
                  <p>{saveError}</p>
                  {attemptStatus === "ambiguous" && (
                    <p className="mt-1">The outcome is uncertain. Retry uses the same details and idempotency key.</p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {!attempt && (
                  <Button type="submit" disabled={!reviewed || createVehicleMutation.isPending}>
                    {createVehicleMutation.isPending ? "Saving…" : additional?"Save and use vehicle":"Save vehicle"}
                  </Button>
                )}
                {attempt && (attemptStatus === "ambiguous" || attemptStatus === "conflict") && (
                  <>
                    <Button type="button" onClick={() => void retryAttempt()} disabled={createVehicleMutation.isPending || selectVehicleMutation.isPending}>
                      {createVehicleMutation.isPending || selectVehicleMutation.isPending ? "Checking save…" : savedAdditional?"Use saved vehicle":"Retry same save"}
                    </Button>
                    {attemptStatus === "conflict" && (
                      <Button type="button" variant="outline" onClick={() => additional?setPickerOpen(true):void checkPrimaryProfileAgain()} disabled={primaryVehicleQuery.isFetching || selectVehicleMutation.isPending}>
                        {primaryVehicleQuery.isFetching ? "Checking profile…" : additional?"Saved vehicles":"Check primary profile"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </form>
          </div>
        </section>
      )}
        </div>
      </div>
      </div>
      <SavedVehiclePicker open={pickerOpen} onOpenChange={setPickerOpen} onSelected={()=>navigate("/dashboard/vehicle",{replace:true})}/>
    </main>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min="0.01"
        step="any"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function CatalogueValue({
  label,
  value,
  unit,
}: {
  label: string;
  value: unknown;
  unit?: string;
}) {
  const rendered =
    typeof value === "number" || typeof value === "string"
      ? `${value}${unit ? ` ${unit}` : ""}`
      : "Not provided";
  return (
    <p className="text-xs text-slate-600">
      <span className="font-medium text-slate-800">{label}:</span> {rendered}
    </p>
  );
}

