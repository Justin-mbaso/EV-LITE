export function validateProductionEnvironment(environment) {
  const exposed = Object.keys(environment).filter(key => /^VITE_/.test(key) && /MONGODB|JWT|OPENAI|BLOB_READ_WRITE|PRIVATE|PASSWORD|SECRET/i.test(key));
  if (exposed.length) throw new Error("Server-only configuration must not use the VITE_ prefix: " + exposed.join(", "));
  let api;
  try { api = new URL(environment.VITE_API_BASE_URL ?? ""); } catch { throw new Error("Set VITE_API_BASE_URL to the deployed HTTPS backend API before a production build."); }
  if (api.protocol !== "https:" || api.username || api.password || api.search || api.hash || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(api.hostname) || !/\/api\/?$/.test(api.pathname)) throw new Error("Production VITE_API_BASE_URL must be an external HTTPS URL ending in /api, without credentials or query parameters.");
  if (environment.VITE_MAPBOX_ACCESS_TOKEN?.startsWith("sk.")) throw new Error("Only a restricted public Mapbox token belongs in the frontend.");
  return api.toString();
}
