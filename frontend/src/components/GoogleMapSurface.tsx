import MapComponent from "@/components/Map";
import { GOOGLE_MAPS_API_KEY } from "@/constants/config";
import type { MapUserLocation, MapViewport, StationMapMarker } from "@/types/map";
import { Loader2 } from "lucide-react";
import { useJsApiLoader } from "@react-google-maps/api";

const GOOGLE_MAPS_LOADER_ID = "evlite-google-maps";
const GOOGLE_MAPS_LIBRARIES: ("places" | "geometry")[] = ["places", "geometry"];

export interface GoogleMapSurfaceProps {
  center: { latitude: number; longitude: number } | null;
  markers?: StationMapMarker[];
  routePath?: Array<{ latitude: number; longitude: number }>;
  userLocation?: MapUserLocation | null;
  onMapLoad?: (map: MapViewport) => void;
  onMapDragStart?: () => void;
  onMapDragEnd?: () => void;
  onMapInteractionStart?: () => void;
  followCenter?: boolean;
  mapStyle?: "discovery" | "navigation";
  className?: string;
  emptyMessage?: string;
}

export default function GoogleMapSurface({
  center,
  markers = [],
  routePath = [],
  userLocation,
  onMapLoad,
  onMapDragStart,
  onMapDragEnd,
  className = "h-full w-full",
  emptyMessage = "No valid station coordinates are available to center the map.",
}: GoogleMapSurfaceProps) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: GOOGLE_MAPS_LOADER_ID,
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-amber-50 p-6 text-center" role="alert">
        <p className="max-w-sm text-sm text-amber-900">
          Google Maps is not configured. Add VITE_GOOGLE_MAPS_API_KEY to the local Vite environment and restart Vite. Station listings remain available.
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-amber-50 p-6 text-center" role="alert">
        <p className="max-w-sm text-sm text-amber-900">
          Google Maps failed to load. Check the browser console for the Maps API error code and verify the key's API and referrer restrictions. Station listings remain available.
        </p>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex h-full w-full items-center justify-center" role="status">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 animate-spin text-slate-400" aria-hidden="true" />
          <p className="text-sm text-slate-500">Loading map…</p>
        </div>
      </div>
    );
  }

  if (!center) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6 text-center">
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  const handleMapLoad = (map: google.maps.Map) => onMapLoad?.({
    setCenter: ({ latitude, longitude }) => map.setCenter({ lat: latitude, lng: longitude }),
    panTo: ({ latitude, longitude }) => map.panTo({ lat: latitude, lng: longitude }),
    setZoom: (zoom) => map.setZoom(zoom),
    getCenter: () => {
      const center = map.getCenter();
      return center ? { latitude: center.lat(), longitude: center.lng() } : null;
    },
    fitCoordinates: (locations, padding = 48) => {
      const valid = locations.filter(({ latitude, longitude }) =>
        Number.isFinite(latitude) && Number.isFinite(longitude) &&
        latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
      );
      if (!valid.length) return;
      const bounds = new window.google.maps.LatLngBounds();
      valid.forEach(({ latitude, longitude }) => bounds.extend({ lat: latitude, lng: longitude }));
      map.fitBounds(bounds, padding);
    },
  });

  return (
    <MapComponent
      className={className}
      center={{ lat: center.latitude, lng: center.longitude }}
      zoom={12}
      markers={markers}
      routePath={routePath}
      userLocation={userLocation}
      options={{ fullscreenControl: true, zoomControl: true }}
      onMapLoad={handleMapLoad}
      onMapDragStart={onMapDragStart}
      onMapDragEnd={onMapDragEnd}
    />
  );
}
