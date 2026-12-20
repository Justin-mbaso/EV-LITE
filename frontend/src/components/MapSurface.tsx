import { mapProvider, mapProviderConfigurationError } from "@/config/mapProvider";
import { lazy, Suspense } from "react";
import type { GoogleMapSurfaceProps } from "@/components/GoogleMapSurface";

const GoogleMapSurface = lazy(() => import("@/components/GoogleMapSurface"));
const MapboxMapSurface = lazy(() => import("@/components/MapboxMapSurface"));

function MapLoadingState({ className = "h-full w-full" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center p-6 text-sm text-slate-500 ${className}`} role="status">
      Loading map provider…
    </div>
  );
}

export default function MapSurface(props: GoogleMapSurfaceProps) {
  if (mapProviderConfigurationError()) {
    return <div className={`flex items-center justify-center bg-amber-50 p-6 text-center ${props.className ?? "h-full w-full"}`} role="alert"><p className="max-w-sm text-sm text-amber-900">{mapProviderConfigurationError()}</p></div>;
  }
  if (mapProvider === "google") {
    return <Suspense fallback={<MapLoadingState className={props.className} />}><GoogleMapSurface {...props} /></Suspense>;
  }
  if (mapProvider === "mapbox") {
    return <Suspense fallback={<MapLoadingState className={props.className} />}><MapboxMapSurface {...props} /></Suspense>;
  }
  return <div className={`flex items-center justify-center bg-amber-50 p-6 text-center ${props.className ?? "h-full w-full"}`} role="alert"><p className="max-w-sm text-sm text-amber-900">Choose Mapbox or Google Maps with VITE_MAP_PROVIDER. Station listings remain available.</p></div>;
}
