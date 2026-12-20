const vehicleCatalogueProviderNames: Record<string, string> = {
  "open-ev-data": "OpenEV Data",
  "us-doe-afdc-2023": "U.S. DOE AFDC",
};

export function vehicleCatalogueProviderLabel(provider: string): string {
  return vehicleCatalogueProviderNames[provider] ?? provider;
}
