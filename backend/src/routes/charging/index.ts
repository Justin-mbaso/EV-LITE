import { Router } from "express";
import { reportedSessionValuesSchema } from "../../schemas/chargingSession.js";
import { saveReportedSessionValues } from "../../services/chargingSessionService.js";
import { requireAuth } from "../../middleware/auth.js";
import {
  startChargingSession,
  endChargingSession,
  updateActiveSession,
  getUserSessions,
  getActiveSession,
  getUserStats,
  validateSessionStart,
  getSessionById,
  getSessionOperation,
} from "../../services/chargingSessionService.js";
import { ChargingSessionError } from "../../services/chargingIntegrity.js";
import {
  startChargingSessionRequestSchema,
  endChargingSessionRequestSchema,
  updateActiveSessionRequestSchema,
  getSessionsRequestSchema,
  sessionIdempotencyKeySchema,
  sessionStatsRequestSchema,
} from "../../schemas/chargingSession.js";

export const chargingRouter = Router();

// All routes require authentication
chargingRouter.use(requireAuth);

chargingRouter.get("/sessions/operation", async (req:any,res)=>{
  const key=sessionIdempotencyKeySchema.safeParse(req.get("Idempotency-Key"));
  if(!key.success)return res.status(400).json({error:"A valid Idempotency-Key is required"});
  try{return res.json({session:await getSessionOperation(req.user.id,key.data)})}
  catch{return res.status(503).json({error:"Could not check your session. Try again."})}
});

chargingRouter.get("/stations/:stationId/session-options", async(req:any,res)=>{
  try{return res.json(await validateSessionStart(req.user.id,{stationId:req.params.stationId,vehicleId:typeof req.query.vehicleId==="string"?req.query.vehicleId:undefined}))}
  catch(error){return res.status(error instanceof ChargingSessionError?error.statusCode:503).json({error:error instanceof ChargingSessionError?error.message:"Session setup is unavailable. Try again."})}
});

/**
 * GET /api/charging/sessions
 * Get user's charging sessions with optional filters
 */
chargingRouter.get("/sessions", async (req: any, res) => {
  try {
    const parse = getSessionsRequestSchema.safeParse(req.query);
    if (!parse.success) {
      return res
        .status(400)
        .json({ error: "Invalid request", details: parse.error.flatten() });
    }

    const sessions = await getUserSessions(req.user.id, parse.data);
    return res.json({ sessions, hasMore: sessions.length === (parse.data.limit ?? (parse.data.filter==="recent"?5:20)), offset: parse.data.offset ?? 0 });
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err?.message || "Failed to get sessions" });
  }
});

/**
 * GET /api/charging/sessions/active
 * Get user's active charging session
 */
chargingRouter.get("/sessions/active", async (req: any, res) => {
  try {
    const session = await getActiveSession(req.user.id);
    if (!session) {
      return res.json({ session: null });
    }
    return res.json({ session });
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err?.message || "Failed to get active session" });
  }
});

/**
 * GET /api/charging/stats
 * Get user's charging statistics
 */
chargingRouter.get("/stats", async (req: any, res) => {
  try {
    const parse=sessionStatsRequestSchema.safeParse(req.query);
    if(!parse.success)return res.status(400).json({error:"Invalid reporting period"});
    const stats = await getUserStats(req.user.id,parse.data);
    return res.json(stats);
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err?.message || "Failed to get stats" });
  }
});

/**
 * POST /api/charging/sessions/start
 * Start a new charging session
 */
chargingRouter.post("/sessions/start", async (req: any, res) => {
  const parse = startChargingSessionRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    const key=sessionIdempotencyKeySchema.safeParse(req.get("Idempotency-Key"));
    if(!key.success)return res.status(400).json({error:"A valid Idempotency-Key is required"});
    const result = await startChargingSession(req.user.id, parse.data,key.data);
    return res.status(201).json(result);
  } catch (err: any) {
    return res
      .status(err instanceof ChargingSessionError ? err.statusCode : 503)
      .json({ error: err instanceof ChargingSessionError ? err.message : "Could not confirm the session start. Check before retrying." });
  }
});

/**
 * POST /api/charging/sessions/end
 * End/stop a charging session
 */
chargingRouter.post("/sessions/end", async (req: any, res) => {
  const parse = endChargingSessionRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    const result = await endChargingSession(req.user.id, parse.data);
    return res.json(result);
  } catch (err: any) {
    return res
      .status(err instanceof ChargingSessionError ? err.statusCode : 503)
      .json({ error: err instanceof ChargingSessionError ? err.message : "Could not confirm the session end. Check before retrying." });
  }
});

/**
 * PUT /api/charging/sessions/active/update
 * Update the active app-managed session record
 */
chargingRouter.put("/sessions/active/update", async (req: any, res) => {
  const parse = updateActiveSessionRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    const result = await updateActiveSession(req.user.id, parse.data);
    return res.json(result);
  } catch (err: any) {
    return res
      .status(400)
      .json({ error: err?.message || "Failed to update session" });
  }
});

chargingRouter.get("/sessions/:sessionId",async(req:any,res)=>{
  try{return res.json({session:await getSessionById(req.user.id,req.params.sessionId)})}
  catch(error){return res.status(error instanceof ChargingSessionError?error.statusCode:503).json({error:error instanceof ChargingSessionError?error.message:"Could not retrieve this session"})}
});

chargingRouter.put("/sessions/:sessionId/reported-values", async (req: any, res) => {
  const parsed = reportedSessionValuesSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid user-reported readings", details: parsed.error.flatten() });
  try { return res.json(await saveReportedSessionValues(req.user.id, req.params.sessionId, parsed.data)); }
  catch (error) { return res.status(error instanceof ChargingSessionError ? error.statusCode : 503).json({ error: error instanceof ChargingSessionError ? error.message : "Could not save your readings. Check the record before retrying." }); }
});

/**
 * GET /api/charging/dashboard
 * Get all dashboard data (sessions, stats, active session) in one call
 */
chargingRouter.get("/dashboard", async (req: any, res) => {
  try {
    const [sessions, stats, activeSession] = await Promise.all([
      getUserSessions(req.user.id, { filter: "all-time", limit: 50 }),
      getUserStats(req.user.id),
      getActiveSession(req.user.id),
    ]);

    return res.json({
      sessions,
      stats,
      activeSession,
    });
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err?.message || "Failed to get dashboard data" });
  }
});
