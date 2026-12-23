export type RuntimeEnvironment = Record<string, string | undefined>;

export const isServerlessRuntime = (environment: RuntimeEnvironment = process.env) => environment.VERCEL === "1" || environment.EVLITE_RUNTIME === "serverless";
export const isProductionRuntime = (environment: RuntimeEnvironment = process.env) => environment.NODE_ENV === "production" || environment.VERCEL === "1";

export function allowedOrigins(environment: RuntimeEnvironment = process.env): string[] {
  const configured = environment.CORS_ORIGINS?.split(",").map(value => value.trim()).filter(Boolean);
  if (!configured?.length) return isProductionRuntime(environment) ? [] : ["http://localhost:5175", "http://127.0.0.1:5175"];
  return configured.filter(value => {
    try {
      const url = new URL(value);
      return url.origin === value && !url.username && !url.password && (url.protocol === "https:" || !isProductionRuntime(environment) && url.protocol === "http:");
    } catch { return false; }
  });
}

// Returns public diagnostic codes only. Never include configuration values in errors.
export function productionConfigurationError(environment: RuntimeEnvironment = process.env): string | null {
  if (!isProductionRuntime(environment)) return null;
  if (environment.NODE_ENV !== "production") return "PRODUCTION_MODE_REQUIRED";
  if (!/^mongodb(?:\+srv)?:\/\/\S+$/.test(environment.MONGODB_URI ?? "") || !environment.MONGODB_DB?.trim()) return "DATABASE_CONFIGURATION_REQUIRED";
  if (!environment.JWT_SECRET || environment.JWT_SECRET.length < 32 || /dev-secret|change-me|replace-with/i.test(environment.JWT_SECRET)) return "STRONG_JWT_SECRET_REQUIRED";
  if (environment.NODE_TLS_REJECT_UNAUTHORIZED === "0" || /(?:tlsInsecure|tlsAllowInvalidCertificates|tlsAllowInvalidHostnames)=true/i.test(environment.MONGODB_URI ?? "")) return "TLS_VERIFICATION_REQUIRED";
  if (environment.DOTENV_CONFIG_OVERRIDE) return "DOTENV_OVERRIDE_REJECTED";
  if (!allowedOrigins(environment).length || allowedOrigins(environment).length !== environment.CORS_ORIGINS?.split(",").filter(value => value.trim()).length) return "EXPLICIT_HTTPS_CORS_ORIGINS_REQUIRED";
  return null;
}
