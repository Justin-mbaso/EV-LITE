import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";
import mongoose from "mongoose";
import { connectToDatabase } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { User } from "../models/User.js";
import { isDatabaseUnavailableError } from "../lib/httpErrors.js";
import type {
  RegisterRequest,
  LoginRequest,
  RefreshRequest,
  UpdateProfileRequest,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
} from "../schemas/auth.js";

const ACCESS_TOKEN_TTL = parseInt(process.env.JWT_ACCESS_TTL_SECS || "900", 10); // 15m
const REFRESH_TOKEN_TTL = parseInt(
  process.env.JWT_REFRESH_TTL_SECS || "1209600",
  10
); // 14d
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

function sanitizeDiagnosticValue(value: unknown): string | number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return undefined;

  const sanitized = value.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 64);
  return sanitized || undefined;
}

function logAuthStage(
  stage: string,
  startedAt: number,
  failed: boolean,
  error?: unknown
) {
  if (process.env.NODE_ENV !== "development") return;

  try {
    const details: {
      stage: string;
      elapsedMs: number;
      readyState: number;
      errorName?: string;
      errorCode?: string | number;
    } = {
      stage: `${stage}.${failed ? "failed" : "completed"}`,
      elapsedMs: Date.now() - startedAt,
      readyState: mongoose.connection.readyState,
    };

    if (failed && error !== null && typeof error === "object") {
      const diagnosticError = error as { name?: unknown; code?: unknown };
      const errorName = sanitizeDiagnosticValue(diagnosticError.name);
      const errorCode = sanitizeDiagnosticValue(diagnosticError.code);
      if (typeof errorName === "string") details.errorName = errorName;
      if (errorCode !== undefined) details.errorCode = errorCode;
    }

    logger.info("[auth.diagnostic]", details);
  } catch {
    // Diagnostics must not affect authentication behavior.
  }
}

async function withAuthStage<T>(
  stage: string,
  operation: () => PromiseLike<T> | T
): Promise<T> {
  const startedAt = Date.now();
  try {
    const result = await operation();
    logAuthStage(stage, startedAt, false);
    return result;
  } catch (error) {
    logAuthStage(stage, startedAt, true, error);
    throw error;
  }
}

function signAccessToken(payload: Record<string, any>) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
}

export async function register(data: RegisterRequest) {
  await withAuthStage("register.database_connection", () =>
    connectToDatabase()
  );
  const existing = await withAuthStage("register.user_lookup", () =>
    User.findOne({ email: data.email })
  );
  if (existing) {
    throw new Error("Email already registered");
  }

  const passwordHash = await withAuthStage("register.password_hash", () =>
    bcrypt.hash(data.password, 12)
  );
  const user = await withAuthStage("register.user_create", () =>
    User.create({
      email: data.email,
      passwordHash,
      name: data.name,
    })
  );

  const tokenId = nanoid();
  const refreshToken = jwt.sign({ sub: user.id, tid: tokenId }, JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_TTL,
  });
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL * 1000);
  user.refreshTokens.push({ tokenId, expiresAt, createdAt: new Date() });
  await withAuthStage("register.refresh_token_persist", () => user.save());

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL,
  };
}

export async function login(data: LoginRequest) {
  await withAuthStage("login.database_connection", () => connectToDatabase());
  const user = await withAuthStage("login.user_lookup", () =>
    User.findOne({ email: data.email })
  );
  if (!user) {
    if (process.env.NODE_ENV === "development") {
      logger.warn("[auth.login] rejected: user_not_found");
    }
    throw new Error("Invalid email or password");
  }
  const ok = await withAuthStage("login.password_compare", () =>
    bcrypt.compare(data.password, user.passwordHash)
  );
  if (!ok) {
    if (process.env.NODE_ENV === "development") {
      logger.warn("[auth.login] rejected: password_mismatch");
    }
    throw new Error("Invalid email or password");
  }

  const tokenId = nanoid();
  const refreshToken = jwt.sign({ sub: user.id, tid: tokenId }, JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_TTL,
  });
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL * 1000);
  user.refreshTokens.push({ tokenId, expiresAt, createdAt: new Date() });
  await withAuthStage("login.refresh_token_persist", () => user.save());

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL,
  };
}

export async function refresh(data: RefreshRequest) {
  await connectToDatabase();
  try {
    const decoded = jwt.verify(data.refreshToken, JWT_SECRET) as any;
    const user = await User.findById(decoded.sub);
    if (!user) throw new Error("User not found");

    const tokenRecord = user.refreshTokens.find(
      (t) => t.tokenId === decoded.tid
    );
    if (!tokenRecord || tokenRecord.expiresAt.getTime() < Date.now()) {
      throw new Error("Refresh token expired or invalid");
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    return { accessToken, expiresIn: ACCESS_TOKEN_TTL };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) throw error;
    throw new Error("Invalid refresh token");
  }
}

export async function revokeRefreshToken(userId: string, tokenId: string) {
  await connectToDatabase();
  await User.updateOne(
    { _id: userId },
    { $pull: { refreshTokens: { tokenId } } }
  );
}

export async function revokeSessionRefreshToken(userId: string, refreshToken: string) {
  let decoded: jwt.JwtPayload;
  try {
    const payload = jwt.verify(refreshToken, JWT_SECRET);
    if (typeof payload === "string") throw new Error("Invalid refresh token");
    decoded = payload;
  } catch {
    throw new Error("Invalid refresh token");
  }
  if (decoded.sub !== userId || typeof decoded.tid !== "string") {
    throw new Error("Invalid refresh token");
  }
  await revokeRefreshToken(userId, decoded.tid);
}

export async function getProfile(userId: string) {
  await connectToDatabase();
  const user = await User.findById(userId).lean();
  if (!user) throw new Error("User not found");
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
  };
}

export async function updateProfile(
  userId: string,
  data: UpdateProfileRequest
) {
  await connectToDatabase();
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name: data.name, avatarUrl: data.avatarUrl } },
    { new: true }
  );
  if (!user) throw new Error("User not found");
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
  };
}

export async function changePassword(
  userId: string,
  data: ChangePasswordRequest
) {
  await connectToDatabase();
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");
  const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
  if (!ok) throw new Error("Current password incorrect");
  user.passwordHash = await bcrypt.hash(data.newPassword, 12);
  await user.save();
  return { success: true };
}

export function passwordRecoveryResponse(token: string): { success: true; token?: string } {
  // Local testing may inspect a reset value; public non-development responses must not disclose it.
  return process.env.NODE_ENV === "development" ? { success: true, token } : { success: true };
}

export async function forgotPassword(data: ForgotPasswordRequest) {
  await connectToDatabase();
  const user = await User.findOne({ email: data.email });
  if (!user) return { success: true }; // don't leak
  const token = nanoid(32);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30m
  user.resetPassword = { token, expiresAt } as any;
  await user.save();
  // In production, send email with token link
  return passwordRecoveryResponse(token);
}

export async function resetPassword(data: ResetPasswordRequest) {
  await connectToDatabase();
  const user = await User.findOne({ "resetPassword.token": data.token });
  if (!user || !user.resetPassword) throw new Error("Invalid reset token");
  if (user.resetPassword.expiresAt.getTime() < Date.now()) {
    throw new Error("Reset token expired");
  }
  user.passwordHash = await bcrypt.hash(data.newPassword, 12);
  user.resetPassword = undefined;
  await user.save();
  return { success: true };
}
