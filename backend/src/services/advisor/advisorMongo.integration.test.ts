import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import express from "express";
import { createServer, type Server } from "node:http";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { test } from "node:test";
import { AdvisorConversation } from "../../models/AdvisorConversation.js";
import { AdvisorDailyUsage } from "../../models/AdvisorDailyUsage.js";
import { AdvisorMessage } from "../../models/AdvisorMessage.js";
import { User } from "../../models/User.js";
import { Vehicle } from "../../models/Vehicle.js";
import { connectToDatabase } from "../../lib/db.js";
import { MongoAdvisorRepository } from "./mongoAdvisorRepository.js";
import { AdvisorConversationService } from "../advisorConversationService.js";
import { AdvisorUsageService, getUtcDateKey } from "../advisorUsageService.js";
import { AdvisorService, type AdvisorProvider } from "../advisorService.js";
import type { AdvisorRepository } from "./advisorTypes.js";
import {
  AdvisorVehicleContextService,
  MongoAdvisorVehicleContextRepository,
  type AdvisorVehicleContext,
} from "./trustedContextService.js";

class IntegrationStubProvider implements AdvisorProvider {
  calls = 0;
  failNext = false;
  histories: Array<Array<{ role: "user" | "assistant"; content: string }>> = [];
  vehicleContexts: AdvisorVehicleContext[] = [];

  async generateReply(input: { history: Array<{ role: "user" | "assistant"; content: string }>; message: string; vehicleContext?: AdvisorVehicleContext }) {
    this.calls += 1;
    this.histories.push(input.history);
    if (input.vehicleContext) this.vehicleContexts.push(input.vehicleContext);
    if (this.failNext) {
      this.failNext = false;
      throw new Error("Synthetic provider outage");
    }
    return {
      content: `Synthetic integration reply ${this.calls}`,
      model: "synthetic-test-model",
      usage: { promptTokens: 2, completionTokens: 3, totalTokens: 5 },
    };
  }
}

test("MongoDB conversation persistence and indexes are isolated to evliter_dev", async (context) => {
  const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../../");
  const developmentEnvPath = resolve(backendDirectory, ".env.development.local");
  const local = dotenv.parse(readFileSync(developmentEnvPath));
  const isolatedUri =
    typeof local.MONGODB_URI === "string" ? local.MONGODB_URI.trim() : "";
  if (
    !/^mongodb(?:\+srv)?:\/\/\S+$/i.test(isolatedUri) ||
    local.MONGODB_DB !== "evliter_dev" ||
    local.NODE_ENV !== "development"
  ) {
    throw new Error("Isolated database configuration is invalid; no connection or writes were attempted.");
  }

  process.env.MONGODB_URI = isolatedUri;
  process.env.MONGODB_DB = "evliter_dev";
  process.env.NODE_ENV = "development";
  await connectToDatabase();
  const activeDatabase = mongoose.connection.db?.databaseName;
  if (activeDatabase !== "evliter_dev") {
    await mongoose.disconnect();
    throw new Error("Connected database was not evliter_dev; no test writes were attempted.");
  }

  const userId = `advisor-integration-${randomUUID()}`;
  const createdConversations: Array<{ userId: string; id: string }> = [];
  const createdContextUserIds: mongoose.Types.ObjectId[] = [];
  const createdContextVehicleIds: mongoose.Types.ObjectId[] = [];
  const repository: AdvisorRepository = new MongoAdvisorRepository();
  const conversationService = new AdvisorConversationService(repository);
  context.after(async () => {
    try {
      await Vehicle.deleteMany({ _id: { $in: createdContextVehicleIds } });
      await User.deleteMany({ _id: { $in: createdContextUserIds } });
      assert.equal(await Vehicle.countDocuments({ _id: { $in: createdContextVehicleIds } }), 0);
      assert.equal(await User.countDocuments({ _id: { $in: createdContextUserIds } }), 0);
      for (const conversation of createdConversations) {
        await conversationService.delete(conversation.userId, conversation.id);
      }
      const testUserIds = createdConversations.map((item) => item.userId);
      await AdvisorDailyUsage.deleteMany({ userId: { $in: testUserIds } });
      assert.equal(
        await AdvisorConversation.countDocuments({ userId: { $in: testUserIds } }),
        0
      );
      assert.equal(
        await AdvisorMessage.countDocuments({ userId: { $in: testUserIds } }),
        0
      );
      assert.equal(
        await AdvisorDailyUsage.countDocuments({ userId: { $in: testUserIds } }),
        0
      );
    } finally {
      await mongoose.disconnect();
    }
  });

  // Build/await the declared indexes only after the live database identity check.
  await Promise.all([
    AdvisorConversation.init(),
    AdvisorMessage.init(),
    AdvisorDailyUsage.init(),
    User.init(),
    Vehicle.init(),
  ]);
  const conversationIndexes = await AdvisorConversation.collection.indexes();
  const messageIndexes = await AdvisorMessage.collection.indexes();
  const usageIndexes = await AdvisorDailyUsage.collection.indexes();
  assert.ok(conversationIndexes.some((index) =>
    index.key.userId === 1 && index.key.status === 1 && index.key.updatedAt === -1
  ));
  assert.ok(messageIndexes.some((index) =>
    index.unique === true &&
    index.key.conversationId === 1 &&
    index.key.sequence === 1 &&
    index.key.roleOrder === 1
  ));
  assert.ok(messageIndexes.some((index) =>
    index.key.userId === 1 && index.key.conversationId === 1 && index.key.sequence === 1
  ));
  assert.ok(messageIndexes.some((index) =>
    index.unique === true &&
    index.key.userId === 1 &&
    index.key.requestId === 1 &&
    index.partialFilterExpression?.role === "user"
  ));
  assert.ok(usageIndexes.some((index) =>
    index.unique === true && index.key.userId === 1 && index.key.dateKey === 1
  ));

  // Synthetic user/profile fixtures are created only after verifying the live
  // connection's database name above and are deleted by the registered hook.
  const ownerPasswordHash = await bcrypt.hash(randomUUID(), 4);
  const contextOwner = await User.create({
    email: `advisor-context-owner-${randomUUID()}@example.invalid`,
    passwordHash: ownerPasswordHash,
  });
  const contextOwnerId = new mongoose.Types.ObjectId(String(contextOwner._id));
  createdContextUserIds.push(contextOwnerId);
  const otherPasswordHash = await bcrypt.hash(randomUUID(), 4);
  const otherOwner = await User.create({
    email: `advisor-context-other-${randomUUID()}@example.invalid`,
    passwordHash: otherPasswordHash,
  });
  const otherOwnerId = new mongoose.Types.ObjectId(String(otherOwner._id));
  createdContextUserIds.push(otherOwnerId);
  const ownVehicle = await Vehicle.create({
    userId: contextOwnerId,
    make: "Synthetic EV",
    vehicleModel: "Owner Model",
    year: 2024,
    batteryCapacityKWh: 82,
    confirmationStatus: "user-confirmed",
    confirmedAt: new Date(),
  });
  const ownVehicleId = new mongoose.Types.ObjectId(String(ownVehicle._id));
  createdContextVehicleIds.push(ownVehicleId);
  const foreignVehicle = await Vehicle.create({
    userId: otherOwnerId,
    make: "Foreign EV",
    vehicleModel: "Other Model",
    year: 2025,
    confirmationStatus: "user-confirmed",
    confirmedAt: new Date(),
  });
  const foreignVehicleId = new mongoose.Types.ObjectId(String(foreignVehicle._id));
  createdContextVehicleIds.push(foreignVehicleId);
  await User.updateOne({ _id: contextOwnerId }, { $set: { primaryVehicleId: ownVehicleId } });
  await User.updateOne({ _id: otherOwnerId }, { $set: { primaryVehicleId: foreignVehicleId } });
  const vehicleContextService = new AdvisorVehicleContextService(new MongoAdvisorVehicleContextRepository());
  const ownerContext = await vehicleContextService.resolve(contextOwnerId.toString());
  assert.equal(ownerContext.vehicle?.identity.make, "Synthetic EV");
  assert.equal(ownerContext.vehicle?.identity.model, "Owner Model");
  assert.equal(ownerContext.vehicle?.profileSpecifications.batteryCapacityKWh?.classification, "unspecified");
  assert.equal(JSON.stringify(ownerContext).includes(contextOwnerId.toString()), false);
  await User.updateOne({ _id: contextOwnerId }, { $set: { primaryVehicleId: foreignVehicleId } });
  assert.deepEqual(await vehicleContextService.resolve(contextOwnerId.toString()), { status: "none" });
  assert.equal((await vehicleContextService.resolve(otherOwnerId.toString())).vehicle?.identity.make, "Foreign EV");
  await User.updateOne({ _id: contextOwnerId }, { $set: { primaryVehicleId: ownVehicleId } });

  const provider = new IntegrationStubProvider();
  const testJwtSecret = "advisor-isolated-integration-test-secret";
  process.env.JWT_SECRET = testJwtSecret;
  const { createAdvisorConversationsRouter } = await import(
    "../../routes/ai/advisorConversations.js"
  );
  const advisorService = new AdvisorService(
    repository,
    new AdvisorUsageService(repository),
    provider
  );
  const dateKey = getUtcDateKey(new Date());
  const app = express();
  app.use(express.json());
  app.use(
    "/api/ai/advisor/conversations",
    createAdvisorConversationsRouter(undefined, {
      conversations: conversationService,
      advisor: advisorService,
    })
  );
  const server: Server = createServer(app);
  await new Promise<void>((resolveListen) =>
    server.listen(0, "127.0.0.1", resolveListen)
  );
  context.after(() =>
    new Promise<void>((resolveClose, rejectClose) =>
      server.close((error) => (error ? rejectClose(error) : resolveClose()))
    )
  );
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}/api/ai/advisor/conversations`;

  const anonymous = await fetch(origin, { method: "POST", body: "{}" });
  assert.equal(anonymous.status, 401);
  const token = jwt.sign({ sub: userId, role: "user" }, testJwtSecret, { expiresIn: 60 });
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const createdResponse = await fetch(origin, { method: "POST", headers, body: "{}" });
  assert.equal(createdResponse.status, 201);
  const createdPayload = await createdResponse.json() as { conversation: { id: string } };
  const conversationId = createdPayload.conversation.id;
  createdConversations.push({ userId, id: conversationId });

  const requestId = randomUUID();
  const messagePayload = { message: "Synthetic isolated persistence check" };
  const firstResponse = await fetch(`${origin}/${conversationId}/messages`, {
    method: "POST",
    headers: { ...headers, "Idempotency-Key": requestId },
    body: JSON.stringify(messagePayload),
  });
  assert.equal(firstResponse.status, 201);
  const first = await firstResponse.json() as {
    status: string;
    message: { user: { status: string }; assistant: { id: string } };
  };
  const duplicateResponse = await fetch(`${origin}/${conversationId}/messages`, {
    method: "POST",
    headers: { ...headers, "Idempotency-Key": requestId },
    body: JSON.stringify(messagePayload),
  });
  assert.equal(duplicateResponse.status, 200);
  const duplicate = await duplicateResponse.json() as {
    message: { assistant: { id: string } };
  };
  assert.equal(first.status, "complete");
  assert.equal(first.message.user.status, "completed");
  assert.equal(duplicate.message.assistant.id, first.message.assistant.id);
  assert.equal(provider.calls, 1);
  assert.equal(await repository.getDailyUsage(userId, dateKey), 1);
  const conflictingRetry = await fetch(`${origin}/${conversationId}/messages`, {
    method: "POST",
    headers: { ...headers, "Idempotency-Key": requestId },
    body: JSON.stringify({ message: "Different synthetic payload" }),
  });
  assert.equal(conflictingRetry.status, 409);
  assert.equal(provider.calls, 1);

  const secondResponse = await fetch(`${origin}/${conversationId}/messages`, {
    method: "POST",
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ message: "Synthetic history ordering check" }),
  });
  assert.equal(secondResponse.status, 201);
  assert.deepEqual(provider.histories[1], [
    { role: "user", content: "Synthetic isolated persistence check" },
    { role: "assistant", content: "Synthetic integration reply 1" },
  ]);

  const listResponse = await fetch(origin, { headers });
  assert.equal(listResponse.status, 200);
  assert.equal((await listResponse.json() as { total: number }).total, 1);
  const retrievedResponse = await fetch(`${origin}/${conversationId}?limit=10&offset=0`, { headers });
  assert.equal(retrievedResponse.status, 200);
  const retrieved = await retrievedResponse.json() as { totalMessages: number; messages: Array<{ role: string; sequence: number }> };
  assert.equal(retrieved.messages.length, 4);
  assert.deepEqual(retrieved?.messages.map((message) => [message.role, message.sequence]), [
    ["user", 1], ["assistant", 1], ["user", 2], ["assistant", 2],
  ]);
  assert.equal(retrieved.totalMessages, 4);
  const otherToken = jwt.sign({ sub: `other-${userId}`, role: "user" }, testJwtSecret, { expiresIn: 60 });
  const foreign = await fetch(`${origin}/${conversationId}`, { headers: { Authorization: `Bearer ${otherToken}` } });
  assert.equal(foreign.status, 404);
  assert.equal(provider.histories[0]?.length, 0);

  const contextOwnerStringId = contextOwnerId.toString();
  const contextConversation = await conversationService.create(contextOwnerStringId);
  createdConversations.push({ userId: contextOwnerStringId, id: contextConversation.id });
  const contextToken = jwt.sign({ sub: contextOwnerStringId, role: "user" }, testJwtSecret, { expiresIn: 60 });
  const contextResponse = await fetch(`${origin}/${contextConversation.id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${contextToken}`, "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
    body: JSON.stringify({
      message: "Use my saved vehicle profile.",
      context: { vehicleId: foreignVehicleId.toString() },
    }),
  });
  assert.equal(contextResponse.status, 201);
  const latestVehicleContext = provider.vehicleContexts[provider.vehicleContexts.length - 1];
  assert.equal(latestVehicleContext?.vehicle?.identity.make, "Synthetic EV");
  assert.equal(latestVehicleContext?.vehicle?.identity.model, "Owner Model");

  const deleted = await fetch(`${origin}/${conversationId}`, { method: "DELETE", headers });
  assert.equal(deleted.status, 200);
  assert.equal(await conversationService.get(userId, conversationId, 10, 0), null);

  const limitedUserId = `advisor-limit-integration-${randomUUID()}`;
  const limitedConversation = await conversationService.create(limitedUserId);
  createdConversations.push({ userId: limitedUserId, id: limitedConversation.id });
  const limitedAdvisor = new AdvisorService(
    repository,
    new AdvisorUsageService(repository, () => new Date(), () => 2),
    provider
  );
  const concurrent = await Promise.allSettled(Array.from({ length: 4 }, (_, index) =>
    limitedAdvisor.sendMessage(limitedUserId, limitedConversation.id, randomUUID(), {
      message: `Synthetic concurrent allowance check ${index}`,
    })
  ));
  assert.equal(concurrent.filter((result) => result.status === "fulfilled").length, 2);
  assert.equal(concurrent.filter((result) => result.status === "rejected").length, 2);
  assert.equal(await repository.getDailyUsage(limitedUserId, dateKey), 2);
  assert.equal(await repository.getDailyUsage(userId, dateKey), 2);

  const failureUserId = `advisor-provider-failure-${randomUUID()}`;
  const failureConversation = await conversationService.create(failureUserId);
  createdConversations.push({ userId: failureUserId, id: failureConversation.id });
  const failureToken = jwt.sign({ sub: failureUserId, role: "user" }, testJwtSecret, { expiresIn: 60 });
  const failureHeaders = {
    Authorization: `Bearer ${failureToken}`,
    "Content-Type": "application/json",
    "Idempotency-Key": randomUUID(),
  };
  const failureBody = JSON.stringify({ message: "Synthetic retryable provider failure" });
  provider.failNext = true;
  const providerFailure = await fetch(
    `${origin}/${failureConversation.id}/messages`,
    { method: "POST", headers: failureHeaders, body: failureBody }
  );
  assert.equal(providerFailure.status, 503);
  const providerFailurePayload = await providerFailure.json() as { code: string; error: string };
  assert.equal(providerFailurePayload.code, "ADVISOR_PROVIDER_UNAVAILABLE");
  assert.equal(providerFailurePayload.error.includes("Synthetic provider outage"), false);
  const failedHistory = await fetch(`${origin}/${failureConversation.id}?limit=10&offset=0`, {
    headers: { Authorization: `Bearer ${failureToken}` },
  });
  assert.equal(failedHistory.status, 200);
  const failedMessages = await failedHistory.json() as {
    messages: Array<{ id: string; role: string; requestId?: string; status?: string; failureCode?: string }>;
  };
  assert.equal(failedMessages.messages.length, 1);
  assert.equal(failedMessages.messages[0]?.status, "failed");
  assert.equal(failedMessages.messages[0]?.failureCode, "advisor_unavailable");
  const failureRequestId = failureHeaders["Idempotency-Key"];
  assert.equal(failedMessages.messages[0]?.requestId, failureRequestId);
  assert.equal(await repository.getDailyUsage(failureUserId, dateKey), 1);

  const recovered = await fetch(
    `${origin}/${failureConversation.id}/messages`,
    { method: "POST", headers: failureHeaders, body: failureBody }
  );
  assert.equal(recovered.status, 200);
  const recoveredPayload = await recovered.json() as {
    status: string;
    reused: boolean;
    message: { user: { id: string }; assistant: { id: string } };
  };
  assert.equal(recoveredPayload.status, "complete");
  assert.equal(recoveredPayload.reused, true);
  const recoveredHistory = await fetch(`${origin}/${failureConversation.id}?limit=10&offset=0`, {
    headers: { Authorization: `Bearer ${failureToken}` },
  });
  const recoveredMessages = await recoveredHistory.json() as {
    messages: Array<{ id: string; role: string; requestId?: string }>;
    totalMessages: number;
  };
  assert.equal(recoveredMessages.totalMessages, 2);
  const messagesForRetry = recoveredMessages.messages.filter(
    (message) => message.requestId === failureRequestId
  );
  assert.equal(messagesForRetry.length, 2);
  assert.equal(messagesForRetry.filter((message) => message.role === "user").length, 1);
  assert.equal(messagesForRetry.filter((message) => message.role === "assistant").length, 1);
  assert.equal(messagesForRetry.find((message) => message.role === "user")?.id, failedMessages.messages[0]?.id);
  assert.equal(recoveredPayload.message.user.id, failedMessages.messages[0]?.id);
  assert.equal(await repository.getDailyUsage(failureUserId, dateKey), 1);
});
