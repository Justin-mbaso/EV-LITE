import { useEffect, useState, type ChangeEvent, type FocusEvent } from "react";
import { useVehicleIdentityOptions } from "./vehicleSpecifications";

export type IdentityField = "make" | "model" | "year" | "trim";
export type IdentityInputs = Record<IdentityField, string>;
const fields: IdentityField[] = ["make", "model", "year", "trim"];
const key = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");

// Search text belongs to the form; only committed identities drive dependent requests.
export function useVehicleIdentityInputs(values: IdentityInputs, change: (field: IdentityField, value: string) => void) {
  const [committed, setCommitted] = useState<IdentityInputs>({ make: "", model: "", year: "", trim: "" });
  const [requested, setRequested] = useState(committed);
  useEffect(() => {
    const timer = window.setTimeout(() => setRequested(committed), 200);
    return () => window.clearTimeout(timer);
  }, [committed]);
  const query = useVehicleIdentityOptions({
    ...(requested.make ? { make: requested.make } : {}),
    ...(requested.make && requested.model ? { model: requested.model } : {}),
    ...(requested.model && /^\d{4}$/.test(requested.year) ? { year: Number(requested.year) } : {}),
  });
  const pendingIdentity = fields.some(field => key(requested[field]) !== key(committed[field]));
  const options = {
    make: query.data?.makes ?? [], model: query.data?.models ?? [],
    year: (query.data?.years ?? []).map(String), trim: query.data?.trims ?? [],
  };
  const commit = (field: IdentityField, text: string) => {
    const canonical = (field === "make" || !pendingIdentity && !query.isPlaceholderData ? options[field].find(option => key(option) === key(text)) : undefined) ?? text.trim();
    if (key(committed[field]) === key(canonical)) return;
    const next = { ...committed, [field]: canonical };
    for (const dependent of fields.slice(fields.indexOf(field) + 1)) {
      next[dependent] = "";
      change(dependent, "");
    }
    setCommitted(next);
  };
  const input = (field: IdentityField, registered?: { onChange?: (event: ChangeEvent<HTMLInputElement>) => unknown; onBlur?: (event: FocusEvent<HTMLInputElement>) => unknown }) => ({
    value: values[field],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      void registered?.onChange?.(event);
      const text = event.target.value;
      change(field, text);
      // Partial typing and Backspace do not erase a valid downstream selection.
      const completeYear = field === "year" && /^\d{4}$/.test(text) && Number(text) >= 1886 && Number(text) <= new Date().getFullYear() + 1;
      // Makes are global options: a pending dependent query must never block switching make.
      if (!text || completeYear || ((field === "make" || !pendingIdentity && !query.isPlaceholderData) && options[field].some(option => key(option) === key(text)))) commit(field, text);
    },
    onBlur: (event: FocusEvent<HTMLInputElement>) => { void registered?.onBlur?.(event); commit(field, values[field]); },
    "data-canonical-id": committed[field] ? `${field}:${fields.slice(0, fields.indexOf(field) + 1).map(part => key(committed[part])).join(":")}` : undefined,
  });
  return { input, query, options, pendingIdentity, hasNoMatches: (field: IdentityField) => Boolean(values[field].trim() && !query.isFetching && !query.isPending && !query.isPlaceholderData && !query.isError && !pendingIdentity && !options[field].some(option => key(option).includes(key(values[field])))) };
}

export type VehicleIdentityController = ReturnType<typeof useVehicleIdentityInputs>;
