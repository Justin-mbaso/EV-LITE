# Smart Advisor conversations (Milestones 1 and 2)

> Gate 1 product decision: remove Smart Advisor from ordinary consumer navigation and UI while retaining this backend capability, its ownership/security controls, stored conversations and tests. The authoritative decision is `../../EVLiter/docs/DECISION_LOG.md` (D03). This document remains an implementation note for the preserved backend.

## Configuration

- `OPENAI_API_KEY` remains server-only and is read through the existing OpenAI client.
- `ADVISOR_OPENAI_MODEL` optionally selects the server-side conversation model. If absent, the backend uses `OPENAI_MODEL`, then `gpt-4o-mini`.
- `ADVISOR_DAILY_MESSAGE_LIMIT` configures the per-user daily limit (default `20`, accepted range `1` to `1000`). The day boundary is UTC midnight.
- Provider calls have a 30 second timeout, explicitly disable SDK-level automatic retries (`maxRetries: 0`), and use a 700 token output limit. Conversation context includes at most the ten most recent completed turns. A tool-assisted answer can make two sequential provider calls, bounded by separate timeouts.

No conversation or message collection uses a TTL index. User-request idempotency and daily quota correctness depend on the declared MongoDB indexes in the Advisor models. A model declaration does not prove that a deployed index exists.

The opt-in MongoDB integration check is `npm.cmd run test:advisor:integration`. It reads only `.env.development.local`, requires `MONGODB_DB=evliter_dev` and `NODE_ENV=development`, connects, verifies the actual selected database name before it creates any test records, and removes only its unique temporary user, vehicle, conversation, message, and quota fixtures afterward. It never calls OpenAI. The check waits for the declared indexes and verifies conversation listing, message ordering, user-scoped idempotency, daily usage uniqueness, and persisted provider-failure recovery against the connected development database.

## Trusted EV context and tools

- Each advisor request resolves the authenticated user's saved primary vehicle from the verified user ID, then checks both vehicle ownership and user-confirmed status. A client-supplied `context.vehicleId` remains accepted for API compatibility but never selects the vehicle or supplies specifications.
- VINs and database identifiers are not sent to the provider. Saved profile values are described as owner-reviewed; the original field source may be unavailable. Associated catalogue values retain their source/provider metadata and are not described as manufacturer-verified. Generic battery capacity stays unclassified, and unknown fields stay absent.
- Station lookup uses the same configured company listings exposed by the existing station service. Those source-controlled listings are reported as configured listing data, not live operations or availability. Distances and user coordinates are not sent.
- The model has only five server-controlled, read-only tools: retrieve primary vehicle context, search configured company stations, calculate a listed station energy charge, estimate charging time, and compare listed connector compatibility. Tool names and arguments are allowlisted and schema-validated. There are no profile, session, account, booking, payment, or arbitrary database/network tools.
- Cost uses exactly one energy amount with an explicit kWh unit in the current user message and a listed station tariff; additional fees remain unknown. Time estimates require explicit current/target percentages and AC/DC type, known usable capacity, vehicle input limit, rated station output, and matching listed connectors. The existing 90% efficiency assumption and non-live station rating are disclosed. Generic capacity is never used as usable capacity.
- Tool-call results are returned to the model for a concise explanation. Prompt/history content cannot expand the allowlist, and invalid tool arguments produce a clarification or unavailable result rather than a database mutation.

## API contract

All paths below are under `/api/ai` and require the existing bearer-token authentication middleware. User ownership always comes from the verified token.

- `POST /advisor/conversations` with `{}` or no body returns `201 { conversation }`.
- `GET /advisor/conversations?limit=25&offset=0` returns `{ conversations, total, limit, offset }`.
- `GET /advisor/conversations/:id?limit=25&offset=0` returns `{ conversation, messages, totalMessages, limit, offset }`, ordered by message sequence.
- `POST /advisor/conversations/:id/messages` requires `Idempotency-Key` (16–128 URL-safe characters) and body `{ "message": "...", "context": { "vehicleId": "..." } }`; `context` is optional and accepted for compatibility, but is not persisted or used to select the vehicle. Trusted vehicle context always comes from the verified user and their saved primary-vehicle reference. A first completed request returns `201`, a completed retry with the same key and normalized payload returns the stored result with `200`, and an in-progress retry returns `202` with the request ID. The service holds a processing lease for 120 seconds; clients should retry with the same key after the indicated delay until a stored result is returned. Failed provider attempts can be retried immediately with the same key. Reusing a key with a different normalized payload returns `409`.
- `DELETE /advisor/conversations/:id` permanently deletes the owned conversation and its messages, returning `{ success: true, deleted: true }`. Missing and foreign-owned conversations both return `404`.

Invalid requests return `400` without reserving quota. The `429 ADVISOR_DAILY_LIMIT` response includes the configured limit, UTC reset time, and current count. Provider failures return a generic `503`; raw provider messages are never returned. Failed provider attempts count once, and retrying the same idempotency key does not increment usage again.

The legacy free-form `/api/ai/chat` endpoint is retired because it accepted caller-selected models and system messages and bypassed conversation persistence and quota enforcement.

## Retry recovery and data handling

- The browser's tab-scoped `sessionStorage` contains only the authenticated user's active conversation ID and an unresolved `{ conversationId, requestId }` marker. It never stores message text, provider output, vehicle data, or access tokens for this feature.
- On reload, the client fetches the saved conversation through the authenticated API, finds the user message by the original request ID, and reuses its persisted content and idempotency key. Completed requests are reconciled from their stored assistant message; processing and failed requests remain retryable with the same key.
- If storage is unavailable, the client refuses to send a message whose retry marker it cannot retain. If the server has not yet persisted an in-flight message, the UI keeps the marker and asks the user to check again; it does not generate a replacement key or resend unknown content.
- A daily-limit rejection is stored as a failed user message with a sanitized failure code and UTC reset timestamp, but it does not reserve or consume quota. Retrying after reset reuses that server record and key. Provider failures count one quota reservation; same-key retries reuse it.
- Deleting a conversation clears its active and pending tab markers. The conversation is deleted server-side using the existing owner-scoped endpoint.

## Provider, quota, and streaming assessment

- The provider is server-only, chooses `ADVISOR_OPENAI_MODEL`, then `OPENAI_MODEL`, then the code default, and sends no VIN, account email, or database identifier in context. The client has a 30-second per-call timeout and each completion is limited to 700 output tokens. A tool-assisted answer may use two sequential completion calls, so the bound is per completion rather than per user turn; usage is aggregated from returned provider metadata where available.
- The 20-message default is an application request allowance, not a billing cap. It is reserved atomically by the unique `(userId, dateKey)` usage record and request IDs prevent duplicate retries from incrementing it. SDK-level retries are disabled so retry timing stays under application control. Same-key retries preserve one stored user message, assistant result and quota reservation; after a provider timeout with an unknown upstream outcome, the retry can still make a second provider request, so upstream billing cannot be guaranteed exactly once. Provider billing depends on actual input/output token usage and the selected model. No live call or account-specific model-access check was performed for this milestone.
- JSON responses remain the transport. Streaming would require durable partial-message state, authenticated stream reconnection, idempotent cancellation/retry semantics, and reconciliation changes. It would complicate the currently persisted complete/processing/failed contract without a demonstrated need, so it is deferred.

## Production index provisioning procedure (not executed)

Production index readiness has not been verified. After a separately approved production change window:

1. Take a current backup and use a controlled database-administration identity against the explicitly selected production database. Do not run the isolated integration test against production.
2. Inspect `getIndexes()` for `advisorconversations`, `advisormessages`, and `advisordailyusages`. Run read-only duplicate checks first for `(conversationId, sequence, roleOrder)`, `(userId, requestId)` among user messages with string request IDs, and `(userId, dateKey)`.
3. If duplicates or incompatible same-name indexes exist, stop and resolve them through the approved data/change process. Do not drop records or indexes as part of this application deployment.
4. Create only missing indexes with the declared definitions below, then read `getIndexes()` again and verify keys, uniqueness and partial filters before enabling the Advisor on that environment:

```javascript
db.advisorconversations.createIndex({ userId: 1, status: 1, updatedAt: -1 });
db.advisormessages.createIndex({ conversationId: 1, sequence: 1, roleOrder: 1 }, { unique: true });
db.advisormessages.createIndex({ userId: 1, conversationId: 1, sequence: 1 });
db.advisormessages.createIndex(
  { userId: 1, requestId: 1 },
  { unique: true, partialFilterExpression: { role: "user", requestId: { $type: "string" } } }
);
db.advisormessages.createIndex({ conversationId: 1, createdAt: -1 });
db.advisordailyusages.createIndex({ userId: 1, dateKey: 1 }, { unique: true });
```

These commands are a runbook only; they were not run against production. Production credentials, connectivity, existing data compatibility, and actual index state remain unverified.
