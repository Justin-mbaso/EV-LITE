import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";

// Synthetic test signing material; no database or environment file is loaded.
process.env.JWT_SECRET = "synthetic-auth-test-signing-key-only";
const service = import("./authService.js");
async function revokeSessionRefreshToken(userId: string, token: string) {
  return (await service).revokeSessionRefreshToken(userId, token);
}

test("logout rejects another user's signed refresh token before accessing the database", async () => {
  const token = jwt.sign({ sub: "another-user", tid: "test-session" }, process.env.JWT_SECRET!);
  await assert.rejects(revokeSessionRefreshToken("requesting-user", token), /Invalid refresh token/);
});

test("logout rejects a refresh token with an invalid signature", async () => {
  const token = jwt.sign({ sub: "requesting-user", tid: "test-session" }, "synthetic-untrusted-test-key");
  await assert.rejects(revokeSessionRefreshToken("requesting-user", token), /Invalid refresh token/);
});

test("logout rejects access-token claims without a refresh-session identifier", async () => {
  const token = jwt.sign({ sub: "requesting-user", role: "user" }, process.env.JWT_SECRET!);
  await assert.rejects(revokeSessionRefreshToken("requesting-user", token), /Invalid refresh token/);
});

test("password recovery never discloses a reset value outside development", async () => {
  const original = process.env.NODE_ENV;
  try {
    for (const mode of ["production", "test", undefined]) {
      if (mode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = mode;
      assert.deepEqual((await service).passwordRecoveryResponse("synthetic-reset-value"), { success: true });
    }
    process.env.NODE_ENV = "development";
    assert.deepEqual((await service).passwordRecoveryResponse("synthetic-reset-value"), { success: true, token: "synthetic-reset-value" });
  } finally {
    if (original === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original;
  }
});
