import { Star, MapPin } from "lucide-react";
import type { ChargingStation } from "@/types/ev";
import { calculateDistance } from "@/utils/getLocation";
import type { LocationData } from "@/types/ev";

interface StationCardProps {
  station: ChargingStation;
  isSelected?: boolean;
  onClick?: () => void;
  userLocation?: LocationData | null;
  showDistance?: boolean;
}

export function StationCard({
  station,
  isSelected = false,
  onClick,
  userLocation,
  showDistance = true,
}: StationCardProps) {
  const distance = userLocation
    ? calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        station.latitude,
        station.longitude
      )
    : station.distance;

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
      className={`cursor-pointer rounded-2xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${
        isSelected
          ? "border-emerald-400 bg-emerald-50/60"
          : "border-slate-200 bg-white hover:border-emerald-200 hover:bg-slate-50"
      }`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start">
        <div className="flex-1 min-w-0">
          <h4 className="truncate font-semibold text-ev-navy">{station.name}</h4>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500">
            {station.address}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="font-medium text-slate-500">
              {station.connectorTypes?.length ?? station.connectors.length} listed connector types · Live availability not reported
            </span>
            {showDistance && distance !== undefined && (
              <span className="flex items-center gap-1 text-slate-500">
                <MapPin className="size-3.5" aria-hidden="true" />
                {distance.toFixed(1)} km
              </span>
            )}
          </div>
        </div>
        <div className="ml-4 shrink-0 text-right">
          {station.rating != null && (
              <div className="mb-1 flex items-center gap-1">
              <Star className="size-4 text-amber-500" aria-hidden="true" />
              <span className="text-sm font-semibold text-ev-navy">
                {station.rating.toFixed(1)}
              </span>
            </div>
          )}
          {station.pricing?.basePrice != null && (
            <p className="text-sm text-slate-500">
              Listed: {station.pricing.currency} {station.pricing.basePrice.toFixed(2)}/kWh
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
