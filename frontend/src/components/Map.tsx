import { GoogleMap, Marker, Polyline } from "@react-google-maps/api";
import { useCallback } from "react";
import type { MapUserLocation } from "@/types/map";

interface MapComponentProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: Array<{
    id: string;
    position: { lat: number; lng: number };
    title: string;
    icon?: string;
    onClick?: () => void;
  }>;
  routePath?: Array<{ latitude: number; longitude: number }>;
  userLocation?: MapUserLocation | null;
  onMapLoad?: (map: google.maps.Map) => void;
  onMapDragStart?: () => void;
  onMapDragEnd?: () => void;
  className?: string;
  mapContainerStyle?: React.CSSProperties;
  options?: google.maps.MapOptions;
}

const defaultMapContainerStyle = {
  width: "100%",
  height: "100%",
};

const defaultOptions: google.maps.MapOptions = {
  zoomControl: true,
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: false,
};

export default function MapComponent({
  center,
  zoom = 12,
  markers = [],
  routePath = [],
  userLocation = null,
  onMapLoad,
  onMapDragStart,
  onMapDragEnd,
  className = "h-96 w-full rounded-lg border border-gray-200",
  mapContainerStyle = defaultMapContainerStyle,
  options = {},
}: MapComponentProps) {
  const validMarkers = markers.filter(({ position }) =>
    Number.isFinite(position.lat) &&
    Number.isFinite(position.lng) &&
    position.lat >= -90 &&
    position.lat <= 90 &&
    position.lng >= -180 &&
    position.lng <= 180
  );

  const handleLoad = useCallback(
    (map: google.maps.Map) => {
      if (onMapLoad) {
        onMapLoad(map);
      }
    },
    [onMapLoad]
  );

  const mergedOptions = { ...defaultOptions, ...options };

  const validRoutePath = routePath.filter(({ latitude, longitude }) =>
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );

  const hasValidUserLocation = userLocation &&
    Number.isFinite(userLocation.latitude) &&
    Number.isFinite(userLocation.longitude) &&
    userLocation.latitude >= -90 &&
    userLocation.latitude <= 90 &&
    userLocation.longitude >= -180 &&
    userLocation.longitude <= 180;

  return (
    <div className={className}>
      <GoogleMap
        center={center}
        zoom={zoom}
        mapContainerStyle={mapContainerStyle}
        options={mergedOptions}
        onLoad={handleLoad}
        onDragStart={onMapDragStart}
        onDragEnd={onMapDragEnd}
      >
        {validRoutePath.length > 1 && (
          <Polyline
            path={validRoutePath.map(({ latitude, longitude }) => ({ lat: latitude, lng: longitude }))}
            options={{
              strokeColor: "#16a34a",
              strokeWeight: 6,
              strokeOpacity: 0.9,
              geodesic: false,
              zIndex: 2,
            }}
          />
        )}

        {hasValidUserLocation && userLocation && (
          <Marker
            position={{ lat: userLocation.latitude, lng: userLocation.longitude }}
            title="Your current location"
            zIndex={1000}
            icon={{
              path: typeof userLocation.headingDegrees === "number"
                ? google.maps.SymbolPath.FORWARD_CLOSED_ARROW
                : google.maps.SymbolPath.CIRCLE,
              fillColor: "#2563eb",
              fillOpacity: 1,
              scale: typeof userLocation.headingDegrees === "number" ? 5 : 8,
              strokeColor: "#ffffff",
              strokeWeight: 3,
              ...(typeof userLocation.headingDegrees === "number"
                ? { rotation: userLocation.headingDegrees }
                : {}),
            }}
          />
        )}

        {/* Render markers */}
        {validMarkers.map((marker) => (
          <Marker
            key={marker.id}
            position={marker.position}
            title={marker.title}
            icon={
              marker.icon
                ? {
                    url: marker.icon,
                    scaledSize: new google.maps.Size(30, 30),
                  }
                : undefined
            }
            onClick={marker.onClick}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

export function MapLoadError() {
  return (
    <div
      role="alert"
      className="min-h-screen bg-white flex flex-col items-center justify-center px-6 text-center"
    >
      <h1 className="text-lg font-medium text-gray-900">
        Google Maps could not be loaded
      </h1>
      <p className="mt-2 max-w-md text-sm text-gray-500">
        Check your connection and verify that VITE_GOOGLE_MAPS_API_KEY and the
        Google Maps JavaScript API are configured for this app.
      </p>
    </div>
  );
}
