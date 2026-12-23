import { useEffect, useState } from "react";
import { CarFront } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResolvedVehicleImage } from "@/services/hooks/resolvedVehicle";
import { useVehicleImage } from "@/services/hooks/vehicleImages";
import type { VehicleImageIdentity } from "@/utils/vehicleImages";

function imageCaption(image: ResolvedVehicleImage): string {
  if (image.source === "licensed" && !image.modelReference) return "Matching vehicle image";
  if (image.modelReference) return "Model reference image · not an exact-trim verification";
  if (image.source === "catalogue") {
    return image.license
      ? `Model reference image · ${image.license}`
      : "Model reference image · catalogue sourced";
  }
  if (image.source === "recognition") {
    return "AI-generated illustration · not a verified photograph or exact-trim image";
  }
  return "Representative model image · not trim-specific";
}

function imageFitClass(image: ResolvedVehicleImage, fit?: "cover" | "contain"): string {
  if (fit === "cover") return "object-cover";
  if (fit === "contain") return "object-contain";
  return image.source === "representative"
    ? "object-cover object-[center_58%] p-0"
    : "object-contain";
}

export function VehicleImage({
  candidates: suppliedCandidates,
  identity,
  className,
  imageClassName,
  captionClassName,
  captionOverride,
  captionPosition = "overlay",
  imageFit,
  showCaption = true,
  emptyTitle = "Vehicle image unavailable",
  emptyDescription = "",
}: {
  candidates: ResolvedVehicleImage[];
  identity?: VehicleImageIdentity | null;
  className: string;
  imageClassName: string;
  captionClassName: string;
  captionOverride?: string;
  captionPosition?: "overlay" | "below";
  imageFit?: "cover" | "contain";
  showCaption?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const resolvedImage = useVehicleImage(identity);
  const discovered: ResolvedVehicleImage[] = resolvedImage.data?.image ? [{ ...resolvedImage.data.image, source: "licensed" }] : [];
  const candidates = [...suppliedCandidates.filter(image => image.source !== "recognition"), ...discovered];
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const candidateKey = candidates.map((candidate) => candidate.url).join("|");
  const image = candidates.find((candidate) => !failedUrls.includes(candidate.url));

  useEffect(() => {
    setFailedUrls([]);
  }, [candidateKey]);

  return (
    <>
      <div data-image-state={image ? "available" : "unavailable"} className={cn("relative isolate overflow-hidden", className)}>
        {image ? (
          <>
          <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
            <span className="absolute -right-[16%] -top-[38%] h-[135%] w-[84%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(52,211,153,0.18)_0%,rgba(16,185,129,0.06)_42%,transparent_72%)] blur-2xl" />
            <span className="absolute bottom-[15%] left-[10%] right-[10%] h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
            <span className="absolute bottom-[5%] left-[17%] h-[15%] w-[66%] rounded-[50%] bg-emerald-400/15 blur-2xl" />
          </div>
          <img
            src={image.url}
            alt={image.alt}
            className={cn(imageClassName, "z-10", imageFitClass(image, imageFit), image.modelReference && "scale-100 object-contain")}
            style={image.source === "recognition" ? {
              maskImage: "radial-gradient(ellipse 118% 112% at 50% 53%, #000 79%, transparent 100%)",
              WebkitMaskImage: "radial-gradient(ellipse 118% 112% at 50% 53%, #000 79%, transparent 100%)",
            } : undefined}
            onError={() =>
              setFailedUrls((previous) =>
                previous.includes(image.url) ? previous : [...previous, image.url]
              )
            }
          />
          {showCaption && captionPosition === "overlay" && (
            <div className={cn(captionClassName, "z-20")}>
              <p>{captionOverride ?? imageCaption(image)}</p>
              {image.credit && <p>{image.credit} · <a href={image.licenseUrl} target="_blank" rel="noreferrer" className="underline">{image.license}</a></p>}
              {image.sourceUrl && (
                <a href={image.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block underline">
                  Image source
                </a>
              )}
            </div>
          )}
          </>
        ) : (
          <div className="vehicle-image-fallback relative z-10 flex min-h-32 flex-col items-center justify-center px-4 py-6 text-center text-current">
            <CarFront className="size-8 text-current opacity-40" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">{emptyTitle}</p>
            {emptyDescription && <p className="mt-1 max-w-xs text-xs leading-5">{emptyDescription}</p>}
          </div>
        )}
      </div>
      {showCaption && image && captionPosition === "below" && (
        <div className={cn("mt-2 text-xs font-medium text-current", captionClassName)}>
          <p>{captionOverride ?? imageCaption(image)}</p>
          {image.credit && <p>{image.credit} · <a href={image.licenseUrl} target="_blank" rel="noreferrer" className="underline">{image.license}</a></p>}
          {image.sourceUrl && (
            <a href={image.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block underline">
              Image source
            </a>
          )}
        </div>
      )}
    </>
  );
}
