/** Presentation only: retain source names and immutable session snapshots. */
export function stationDisplayName(name: string, provenance?: string): string {
  return provenance === "demonstration"
    ? name.replace(/\s*(?:\(\s*demo\s*\)|\[\s*demo\s*\])\s*$/i, "").trim() || name
    : name;
}
