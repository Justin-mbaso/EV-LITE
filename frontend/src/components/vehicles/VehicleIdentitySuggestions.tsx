import type { VehicleIdentityController } from "@/services/hooks/vehicleIdentityInputs";
import { Button } from "@/components/ui/button";

// Native searchable suggestions keep free-form entry available for regional imports.
export function VehicleIdentitySuggestions({ prefix, controller }: { prefix: string; controller: VehicleIdentityController }) {
  const { query, options, pendingIdentity } = controller;
  return <>
    {(["make", "model", "year", "trim"] as const).map(field => <datalist key={field} id={`${prefix}-${field}s`}>
      {options[field].map(value => <option key={value} value={value} disabled={field !== "make" && (pendingIdentity || query.isPlaceholderData)} />)}
    </datalist>)}
    {(query.isPending || query.isFetching || pendingIdentity) && <p className="caption" role="status">Loading vehicle suggestions…</p>}
    {query.isError && <div><p className="caption" role="status">Suggestions unavailable. You can enter your vehicle manually.</p><Button type="button" variant="ghost" size="sm" onClick={() => void query.refetch()}>Retry suggestions</Button></div>}
    {!query.isError && (["make", "model", "year", "trim"] as const).some(controller.hasNoMatches) && <p className="caption" role="status">No matching catalogue option. You can review your entered details manually.</p>}
  </>;
}
