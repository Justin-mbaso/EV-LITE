export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? error.name : "";
  return typeof name === "string" && /^(Mongo(?:Network|NetworkTimeout|ServerSelection|NotConnected|TopologyClosed|API)Error|Mongoose(?:ServerSelection|Timeout)?Error|DatabaseStartupTimeoutError)$/.test(name);
}

const publicAuthMessages = new Set(["Email already registered", "Invalid email or password", "User not found", "Refresh token expired or invalid", "Invalid refresh token", "Current password incorrect", "Invalid reset token", "Reset token expired"]);
export function authenticationFailure(error: unknown, expectedStatus: number, fallback: string) {
  if (isDatabaseUnavailableError(error)) return { status: 503, body: { error: "Authentication is temporarily unavailable. Try again.", code: "DATABASE_UNAVAILABLE" } };
  if (error && typeof error === "object" && "code" in error && error.code === 11000) return { status: 400, body: { error: "Email already registered" } };
  if (error instanceof Error && publicAuthMessages.has(error.message)) return { status: expectedStatus, body: { error: error.message } };
  return { status: 500, body: { error: fallback, code: "INTERNAL_ERROR" } };
}
