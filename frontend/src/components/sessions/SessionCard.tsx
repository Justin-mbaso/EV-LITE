import {
  MapPin,
  Clock,
  Zap,
  Battery,
  DollarSign,
} from "lucide-react";
import type { ChargingSession } from "@/types/ev";
import { formatDuration, formatDate, formatTime } from "@/utils/formatting";
import { cleanStationName, getStatusColor } from "@/utils/charging";

interface SessionCardProps {
  session: ChargingSession;
}

function formatMetric(
  value: number | null | undefined,
  metricProvenance: ChargingSession["metricProvenance"],
  decimals: number,
  unit: string,
  prefix = ""
) {
  if (
    metricProvenance !== "charger-telemetry" ||
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "Unavailable";
  }

  return `${prefix}${value.toFixed(decimals)}${unit}`;
}

export function SessionCard({ session }: SessionCardProps) {
  const sessionMode =
    session.sessionMode === "charger-integrated"
      ? "Charger-integrated"
      : "App-managed";
  const statusLabel =
    {
      active: "Active record",
      completed: "Ended",
      cancelled: "Cancelled",
    }[session.status];

  return (
    <article className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.035)] sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 mb-1">
            <h3 className="truncate font-semibold text-ev-navy">
              {session.station?.name || cleanStationName(session.stationName)}
            </h3>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getStatusColor(
                session.status
              )} border-current`}
            >
              {statusLabel}
            </span>
          </div>
          <p
            className={
              sessionMode === "App-managed"
                ? "text-xs font-medium text-amber-800"
                : "text-xs text-slate-500"
            }
          >
            {sessionMode} record
            {sessionMode === "App-managed" &&
              " · Live charger telemetry unavailable"}
          </p>
          {session.station?.address && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{session.station.address}</span>
            </p>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50/80 p-3 md:grid-cols-4">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-slate-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-500">Duration</p>
            <p className="text-sm font-semibold text-ev-navy">
              {session.duration == null ? "Unavailable" : formatDuration(session.duration)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-slate-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-500">Average Power</p>
            <p className="text-sm font-semibold text-ev-navy">
              {formatMetric(
                session.averagePower,
                session.metricProvenance,
                1,
                " kW"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Battery className="size-4 text-slate-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-500">Energy</p>
            <p className="text-sm font-semibold text-ev-navy">
              {formatMetric(
                session.energyDelivered,
                session.metricProvenance,
                2,
                " kWh"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DollarSign className="size-4 text-slate-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-500">Cost</p>
            <p className="text-sm font-semibold text-ev-navy">
              {formatMetric(
                session.totalCost,
                session.metricProvenance,
                2,
                "",
                "NGN "
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Date/Time */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{formatDate(session.startTime)}</span>
        <span>{formatTime(session.startTime)}</span>
      </div>
    </article>
  );
}
