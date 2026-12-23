import { Router } from "express";
import { connectToDatabase } from "../../lib/db.js";
import {
  register as registerSvc,
  login as loginSvc,
  refresh as refreshSvc,
  revokeSessionRefreshToken,
  getProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} from "../../services/authService.js";
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../../schemas/auth.js";
import { requireAuth } from "../../middleware/auth.js";
import { authenticationFailure } from "../../lib/httpErrors.js";
import type { Response } from "express";

function rejectAuthentication(res: Response, error: unknown, expectedStatus: number, fallback: string) {
  const failure = authenticationFailure(error, expectedStatus, fallback);
  return res.status(failure.status).json(failure.body);
}

export const authRouter = Router();

authRouter.get("/health", async (_req, res) => {
  try {
    await connectToDatabase();
    return res.json({ status: "ok" });
  } catch {
    return res.status(503).json({ status: "error", message: "Database is temporarily unavailable" });
  }
});

authRouter.post("/register", async (req, res) => {
  const parse = registerSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    const result = await registerSvc(parse.data);
    return res.status(201).json(result);
  } catch (err: any) {
    return rejectAuthentication(res, err, 400, "Registration failed");
  }
});

authRouter.post("/login", async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    const result = await loginSvc(parse.data);
    return res.json(result);
  } catch (err: any) {
    return rejectAuthentication(res, err, 401, "Login failed");
  }
});

authRouter.post("/refresh", async (req, res) => {
  const parse = refreshSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    const result = await refreshSvc(parse.data);
    return res.json(result);
  } catch (err: any) {
    return rejectAuthentication(res, err, 401, "Refresh failed");
  }
});

authRouter.post("/logout", requireAuth, async (req: any, res) => {
  const parse = refreshSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: "Invalid request" });
  }
  try {
    await revokeSessionRefreshToken(req.user.id, parse.data.refreshToken);
    return res.json({ success: true });
  } catch {
    return res.status(400).json({ error: "Could not revoke refresh token" });
  }
});

authRouter.get("/me", requireAuth, async (req: any, res) => {
  try {
    const profile = await getProfile(req.user.id);
    return res.json(profile);
  } catch (err: any) {
    return rejectAuthentication(res, err, 404, "Could not retrieve the account");
  }
});

authRouter.put("/me", requireAuth, async (req: any, res) => {
  const parse = updateProfileSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    const profile = await updateProfile(req.user.id, parse.data);
    return res.json(profile);
  } catch (err: any) {
    return rejectAuthentication(res, err, 400, "Update failed");
  }
});

authRouter.put("/password", requireAuth, async (req: any, res) => {
  const parse = changePasswordSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    await changePassword(req.user.id, parse.data);
    return res.json({ success: true });
  } catch (err: any) {
    return rejectAuthentication(res, err, 400, "Password change failed");
  }
});

authRouter.post("/forgot-password", async (req, res) => {
  const parse = forgotPasswordSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    const result = await forgotPassword(parse.data);
    return res.json(result);
  } catch (err: any) {
    return rejectAuthentication(res, err, 400, "Request failed");
  }
});

authRouter.post("/reset-password", async (req, res) => {
  const parse = resetPasswordSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }
  try {
    await resetPassword(parse.data);
    return res.json({ success: true });
  } catch (err: any) {
    return rejectAuthentication(res, err, 400, "Reset failed");
  }
});
