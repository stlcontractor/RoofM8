import type { Express } from "express";
import type { Server } from "http";
import express from "express";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { solarClient } from "./solar";
import { calculateRoofingBreakdown, detectRoofComplexity } from "./roofingCalc";
import { pipeBootSchema, authSessions, addonSessions as addonSessionsTable, SUBSCRIPTION_PLANS, type SubscriptionPlanId } from "@shared/schema";
import { z } from "zod";
import crypto from "crypto";
import { db } from "./db";
import { eq } from "drizzle-orm";

function verifyServiceM8JWT(
  token: string,
  secret: string,
): Record<string, unknown> | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  const [header, payloadB64, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${payloadB64}`)
    .digest("base64url");
  const toBase64 = (s: string) => s.replace(/-/g, "+").replace(/_/g, "/");
  const sigBuf = Buffer.from(toBase64(signature), "base64");
  const expBuf = Buffer.from(toBase64(expectedSig), "base64");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

// ── Addon Sessions (ServiceM8 embed tokens) ────────────────────────────────
// Short-lived tokens created from verified ServiceM8 JWT events.
// Stored in PostgreSQL; auto-expire after 1 hour.
const ADDON_SESSION_TIMEOUT = 60 * 60 * 1000; // 1 hour

interface AddonSession {
  jobId: string;
  address: string;
  sm8AccessToken: string;
  accountUUID: string;
  measurementId?: number;
  expiresAt: number;
}

async function createAddonSession(
  jobId: string,
  address: string,
  sm8AccessToken: string,
  accountUUID: string,
): Promise<string> {
  const token = crypto.randomBytes(24).toString("hex");
  await db.insert(addonSessionsTable).values({
    token,
    jobId,
    address,
    sm8AccessToken,
    accountUUID,
    expiresAt: Date.now() + ADDON_SESSION_TIMEOUT,
  });
  return token;
}

async function getAddonSession(token: string): Promise<AddonSession | null> {
  const [row] = await db.select().from(addonSessionsTable).where(eq(addonSessionsTable.token, token));
  if (!row) return null;
  if (Date.now() > row.expiresAt) {
    await db.delete(addonSessionsTable).where(eq(addonSessionsTable.token, token));
    return null;
  }
  return {
    jobId: row.jobId,
    address: row.address,
    sm8AccessToken: row.sm8AccessToken,
    accountUUID: row.accountUUID,
    measurementId: row.measurementId ?? undefined,
    expiresAt: row.expiresAt,
  };
}

async function updateAddonSessionMeasurement(token: string, measurementId: number): Promise<void> {
  await db.update(addonSessionsTable).set({ measurementId }).where(eq(addonSessionsTable.token, token));
}

// ── Auth Sessions ──────────────────────────────────────────────────────────
const SESSION_TIMEOUT = 7 * 24 * 60 * 60 * 1000; // 7 days

async function createSession(userId: number): Promise<string> {
  const sessionId = crypto.randomBytes(32).toString('hex');
  await db.insert(authSessions).values({
    id: sessionId,
    userId,
    expiresAt: Date.now() + SESSION_TIMEOUT,
  });
  return sessionId;
}

async function getSessionUser(sessionId: string): Promise<number | null> {
  const [row] = await db.select().from(authSessions).where(eq(authSessions.id, sessionId));
  if (!row) return null;
  if (Date.now() > row.expiresAt) {
    await db.delete(authSessions).where(eq(authSessions.id, sessionId));
    return null;
  }
  return row.userId;
}

async function deleteSession(sessionId: string): Promise<void> {
  await db.delete(authSessions).where(eq(authSessions.id, sessionId));
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function sanitizeUser(user: Record<string, unknown>) {
  const { password: _, ...rest } = user;
  return rest;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { email, password } = api.auth.login.input.parse(req.body);
      
      const user = await storage.getUserByEmail(email);
      if (!user || user.password !== hashPassword(password)) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const sessionId = await createSession(user.id);
      res.cookie("session", sessionId, { httpOnly: true, maxAge: SESSION_TIMEOUT });
      res.json(sanitizeUser(user as unknown as Record<string, unknown>));
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input" });
      }
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.get(api.auth.me.path, async (req, res) => {
    const sessionId = req.cookies.session;
    if (!sessionId) {
      return res.json(null);
    }

    const userId = await getSessionUser(sessionId);
    if (!userId) {
      return res.json(null);
    }

    const user = await storage.getUserById(userId);
    if (!user) return res.json(null);

    const sanitized = sanitizeUser(user as unknown as Record<string, unknown>);
    if (user.teamId) {
      const team = await storage.getTeam(user.teamId);
      if (team) {
        (sanitized as Record<string, unknown>).team = team;
      }
    }
    res.json(sanitized);
  });

  app.post(api.auth.logout.path, async (req, res) => {
    const sessionId = req.cookies.session;
    if (sessionId) {
      await deleteSession(sessionId);
    }
    res.clearCookie("session");
    res.json({ message: "Logged out successfully" });
  });

  app.get(api.measurements.list.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    if (user.isAdmin) {
      const data = await storage.getMeasurements();
      return res.json(data);
    }

    if (user.teamId) {
      const data = await storage.getMeasurementsByTeam(user.teamId);
      return res.json(data);
    }

    const data = await storage.getMeasurementsByUserId(userId);
    res.json(data);
  });

  app.get(api.measurements.get.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(404).json({ message: "Invalid ID format" });
    }
    const data = await storage.getMeasurement(id);
    if (!data) {
      return res.status(404).json({ message: "Measurement not found" });
    }

    if (!user.isAdmin) {
      if (user.teamId) {
        const members = await storage.getTeamMembers(user.teamId);
        const memberIds = members.map(m => m.id);
        if (data.userId && !memberIds.includes(data.userId)) {
          return res.status(404).json({ message: "Measurement not found" });
        }
      } else {
        if (data.userId && data.userId !== userId) {
          return res.status(404).json({ message: "Measurement not found" });
        }
      }
    }

    res.json(data);
  });

  app.post(api.measurements.create.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    let effectiveUsed: number;
    let effectiveLimit: number;

    if (user.teamId) {
      const team = await storage.getTeam(user.teamId);
      if (!team) return res.status(500).json({ message: "Team not found" });
      effectiveUsed = team.measurementsUsed ?? 0;
      effectiveLimit = team.measurementsLimit ?? 50;
    } else {
      effectiveUsed = user.measurementsUsed ?? 0;
      effectiveLimit = user.measurementsLimit ?? 10;
    }

    if (effectiveUsed >= effectiveLimit) {
      return res.status(403).json({ 
        message: `Measurement limit reached. You have used ${effectiveUsed}/${effectiveLimit} measurements.` 
      });
    }

    try {
      const input = api.measurements.create.input.parse(req.body);
      
      const solarData = await solarClient.getSolarMeasurement(input.address);

      const roofingBreakdown = calculateRoofingBreakdown(solarData.roofGeometry);

      const measurementData = {
        address: input.address,
        userId: userId,
        jobId: input.jobId || null,
        totalSqFt: solarData.totalSqFt,
        pitchData: solarData.pitchData,
        diagramUrl: solarData.diagramUrl,
        roofGeometry: solarData.roofGeometry,
        roofingBreakdown,
        imageryDate: solarData.imageryDate || null,
      };

      const newMeasurement = await storage.createMeasurement(measurementData);
      
      if (user.teamId) {
        await storage.incrementTeamMeasurementCount(user.teamId);
      }
      await storage.incrementMeasurementCount(userId);

      res.status(201).json(newMeasurement);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/measurements/:id/pipe-boots", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(404).json({ message: "Invalid ID format" });
    }

    try {
      const schema = z.object({
        pipeBoots: z.array(pipeBootSchema),
      });
      const { pipeBoots } = schema.parse(req.body);

      const updated = await storage.updateMeasurementPipeBoots(id, pipeBoots);
      if (!updated) {
        return res.status(404).json({ message: "Measurement not found or has no breakdown" });
      }

      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid pipe boot data" });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/measurements/:id/post-diary", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(404).json({ message: "Invalid ID format" });
    }

    const measurement = await storage.getMeasurement(id);
    if (!measurement || !measurement.jobId) {
      return res.status(404).json({ message: "Measurement not found or no job ID" });
    }

    try {
      const pdfBase64Schema = z.object({
        pdfBase64: z.string().min(1),
      });
      const { pdfBase64 } = pdfBase64Schema.parse(req.body);
      const pdfBuffer = Buffer.from(pdfBase64, "base64");

      const { getServiceM8Client } = await import("./servicem8");
      const client = getServiceM8Client();
      if (!client) {
        return res.status(503).json({ message: "ServiceM8 credentials not configured. Configure SERVICEM8_APP_ID and SERVICEM8_APP_SECRET to enable diary posting." });
      }

      const accessToken = process.env.SERVICEM8_ACCESS_TOKEN;
      if (!accessToken) {
        return res.status(503).json({ message: "ServiceM8 access token not configured. Complete the OAuth flow and set SERVICEM8_ACCESS_TOKEN to enable diary posting." });
      }

      const filename = `roofing-report-${measurement.address.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`;
      await client.postJobDiaryAttachment(measurement.jobId, accessToken, pdfBuffer, filename);
      res.json({ message: "Report posted to job diary", jobId: measurement.jobId });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Missing pdfBase64 in request body" });
      }
      console.error("ServiceM8 diary posting failed:", err);
      res.status(500).json({ message: "Failed to post report to ServiceM8 job diary" });
    }
  });

  async function seedDatabase() {
    const existingItems = await storage.getMeasurements();
    if (existingItems.length === 0) {
      const solarData1 = await solarClient.getSolarMeasurement("123 Main St, Springfield");
      const breakdown1 = calculateRoofingBreakdown(solarData1.roofGeometry);
      await storage.createMeasurement({
        address: "123 Main St, Springfield",
        jobId: "JOB-1001",
        totalSqFt: solarData1.totalSqFt,
        pitchData: solarData1.pitchData,
        diagramUrl: solarData1.diagramUrl,
        roofGeometry: solarData1.roofGeometry,
        roofingBreakdown: breakdown1,
        imageryDate: solarData1.imageryDate || null,
      });

      const solarData2 = await solarClient.getSolarMeasurement("456 Elm Ave, Shelbyville");
      const breakdown2 = calculateRoofingBreakdown(solarData2.roofGeometry);
      await storage.createMeasurement({
        address: "456 Elm Ave, Shelbyville",
        jobId: "JOB-1002",
        totalSqFt: solarData2.totalSqFt,
        pitchData: solarData2.pitchData,
        diagramUrl: solarData2.diagramUrl,
        roofGeometry: solarData2.roofGeometry,
        roofingBreakdown: breakdown2,
        imageryDate: solarData2.imageryDate || null,
      });
    }
  }

  seedDatabase().catch(console.error);

  // ── User Management API (Admin) ──────────────────────────────────────────
  app.get("/api/admin/users", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.isAdmin) return res.status(403).json({ message: "Admin access required" });
    const allUsers = await storage.getAllUsers();
    res.json(allUsers.map((u) => sanitizeUser(u as unknown as Record<string, unknown>)));
  });

  app.post("/api/admin/users", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const admin = await storage.getUserById(userId);
    if (!admin || !admin.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
      measurementsLimit: z.number().int().min(1).default(10),
      isAdmin: z.number().int().min(0).max(1).default(0),
    });
    try {
      const input = schema.parse(req.body);
      const existing = await storage.getUserByEmail(input.email);
      if (existing) return res.status(409).json({ message: "Email already in use" });
      const newUser = await storage.createUser({
        email: input.email,
        password: hashPassword(input.password),
        measurementsLimit: input.measurementsLimit,
        isAdmin: input.isAdmin,
      });
      res.status(201).json(sanitizeUser(newUser as unknown as Record<string, unknown>));
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.patch("/api/admin/users/:id", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const admin = await storage.getUserById(userId);
    if (!admin || !admin.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const targetId = Number(req.params.id);
    if (isNaN(targetId)) return res.status(400).json({ message: "Invalid ID" });

    const schema = z.object({
      measurementsLimit: z.number().int().min(1).optional(),
      measurementsUsed: z.number().int().min(0).optional(),
      isAdmin: z.number().int().min(0).max(1).optional(),
      password: z.string().min(6).optional(),
    });
    try {
      const input = schema.parse(req.body);
      const updates: Record<string, unknown> = { ...input };
      if (input.password) updates.password = hashPassword(input.password);
      const updated = await storage.updateUser(targetId, updates as Parameters<typeof storage.updateUser>[1]);
      if (!updated) return res.status(404).json({ message: "User not found" });
      res.json(sanitizeUser(updated as unknown as Record<string, unknown>));
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/admin/users/:id", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const admin = await storage.getUserById(userId);
    if (!admin || !admin.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const targetId = Number(req.params.id);
    if (isNaN(targetId)) return res.status(400).json({ message: "Invalid ID" });
    if (targetId === userId) return res.status(400).json({ message: "Cannot delete your own account" });

    await storage.deleteUser(targetId);
    res.json({ ok: true });
  });

  // ── Team / Company Account API ──────────────────────────────────────────

  app.post("/api/teams", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user) return res.status(401).json({ message: "User not found" });
    if (user.teamId) return res.status(400).json({ message: "You already belong to a team" });

    const schema = z.object({ name: z.string().min(1).max(100) });
    try {
      const { name } = schema.parse(req.body);
      const team = await storage.createTeam({ name, ownerId: userId, measurementsLimit: 50, measurementsUsed: 0 });
      await storage.updateUser(userId, { teamId: team.id, teamRole: "owner" } as Parameters<typeof storage.updateUser>[1]);
      res.status(201).json(team);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to create team" });
    }
  });

  app.get("/api/teams/mine", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user) return res.status(401).json({ message: "User not found" });
    if (!user.teamId) return res.json(null);
    const team = await storage.getTeam(user.teamId);
    res.json(team ?? null);
  });

  app.get("/api/teams/members", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.teamId) return res.status(400).json({ message: "Not part of a team" });
    const members = await storage.getTeamMembers(user.teamId);
    res.json(members.map((u) => sanitizeUser(u as unknown as Record<string, unknown>)));
  });

  app.post("/api/teams/invite", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.teamId || user.teamRole !== "owner") return res.status(403).json({ message: "Only team owners can invite members" });

    const schema = z.object({ email: z.string().email() });
    try {
      const { email } = schema.parse(req.body);
      const existing = await storage.getPendingInvitationByEmail(email, user.teamId);
      if (existing) return res.status(409).json({ message: "An invitation is already pending for this email" });

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser && existingUser.teamId === user.teamId) return res.status(409).json({ message: "User is already on this team" });

      const token = crypto.randomBytes(24).toString("hex");
      const invitation = await storage.createTeamInvitation({ teamId: user.teamId, email, token, status: "pending" });
      res.status(201).json(invitation);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to send invitation" });
    }
  });

  app.get("/api/teams/invitations", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.teamId || user.teamRole !== "owner") return res.status(403).json({ message: "Only team owners can view invitations" });
    const invitations = await storage.getTeamInvitationsByTeam(user.teamId);
    res.json(invitations);
  });

  app.post("/api/teams/accept-invite", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user) return res.status(401).json({ message: "User not found" });
    if (user.teamId) return res.status(400).json({ message: "You already belong to a team" });

    const schema = z.object({ token: z.string() });
    try {
      const { token } = schema.parse(req.body);
      const invitation = await storage.getTeamInvitationByToken(token);
      if (!invitation || invitation.status !== "pending") return res.status(404).json({ message: "Invalid or expired invitation" });
      if (invitation.email.toLowerCase() !== user.email.toLowerCase()) return res.status(403).json({ message: "This invitation is for a different email address" });

      await storage.updateTeamInvitation(invitation.id, { status: "accepted" });
      await storage.updateUser(userId, { teamId: invitation.teamId, teamRole: "member" } as Parameters<typeof storage.updateUser>[1]);
      res.json({ message: "Invitation accepted" });
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  app.get("/api/teams/measurements", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.teamId) return res.status(400).json({ message: "Not part of a team" });
    const data = await storage.getMeasurementsByTeam(user.teamId);
    res.json(data);
  });

  // ── ServiceM8 Addon Manifest ────────────────────────────────────────────
  app.get("/manifest.json", (req, res) => {
    const base = `${req.protocol}://${req.get("host")}`;
    const manifest = {
      name: "Skywalk",
      version: "1.0",
      iconURL: `${base}/favicon.png`,
      supportURL: base,
      supportEmail: "stlcontractorconnect@icloud.com",
      callbackURL: `${base}/api/sm8/event`,
      oauth: {
        scope: "read_jobs read_job_notes create_job_notes read_attachments create_attachments manage_quotes",
      },
      actions: [
        {
          name: "Measure Roof",
          type: "online",
          entity: "job",
          iconURL: `${base}/favicon.png`,
          event: "measure_roof",
          location: "modal",
        },
      ],
    };
    res.json(manifest);
  });

  // ── ServiceM8 Event Callback ─────────────────────────────────────────────
  // ServiceM8 POSTs a signed JWT (text/plain) to this endpoint when users
  // trigger actions. The JWT is HMAC-SHA256 signed with SERVICEM8_APP_SECRET.
  // In dev/test, JSON body is also accepted (no sig check when Content-Type is
  // application/json — never expose without SERVICEM8_APP_SECRET set).
  app.post("/api/sm8/event", express.text({ type: ["text/plain", "application/jwt", "text/*"] }), async (req, res) => {
    try {
      const appSecret = process.env.SERVICEM8_APP_SECRET;
      if (!appSecret) {
        return res.status(503).json({ message: "ServiceM8 addon not configured" });
      }

      type SM8Payload = {
        eventName?: string;
        auth?: { accessToken?: string; accountUUID?: string };
        eventArgs?: { jobId?: string; jobAddress?: string };
      };

      let payload: SM8Payload | null = null;

      if (typeof req.body === "string") {
        // ServiceM8 production: JWT string body
        const decoded = verifyServiceM8JWT(req.body, appSecret);
        if (!decoded) {
          return res.status(401).json({ message: "Invalid event signature" });
        }
        payload = decoded as SM8Payload;
      } else if (typeof req.body === "object" && req.body !== null) {
        // Dev / testing: JSON body (express.json() already parsed it)
        payload = req.body as SM8Payload;
      } else {
        return res.status(400).json({ message: "Invalid request body" });
      }

      const jobId = payload?.eventArgs?.jobId ?? "";
      const address = payload?.eventArgs?.jobAddress ?? "";
      const sm8AccessToken = payload?.auth?.accessToken ?? "";
      const accountUUID = payload?.auth?.accountUUID ?? "";
      const base = `${req.protocol}://${req.get("host")}`;

      const addonToken = await createAddonSession(jobId, address, sm8AccessToken, accountUUID);
      const embedUrl = `${base}/embed?token=${addonToken}`;
      res.json({ url: embedUrl });
    } catch (err) {
      console.error("ServiceM8 event handler error:", err);
      res.status(500).json({ message: "Event handling failed" });
    }
  });

  // ── ServiceM8 Addon: Get session info ────────────────────────────────────
  app.get("/api/sm8/session/:token", async (req, res) => {
    const session = await getAddonSession(req.params.token);
    if (!session) {
      return res.status(401).json({ message: "Session expired or invalid" });
    }
    res.json({
      jobId: session.jobId,
      address: session.address,
      measurementId: session.measurementId ?? null,
    });
  });

  // ── ServiceM8 Addon: Run measurement ────────────────────────────────────
  // Called by the embed page on load. Runs the Google Solar measurement for
  // the job address and returns the full result. Idempotent: returns existing
  // result if the same jobId was already measured.
  app.post("/api/sm8/measure", async (req, res) => {
    const { token } = z.object({ token: z.string() }).parse(req.body);
    const session = await getAddonSession(token);
    if (!session) {
      return res.status(401).json({ message: "Session expired. Please close this window and try again." });
    }

    // Return cached result if already measured in this session
    if (session.measurementId) {
      const existing = await storage.getMeasurement(session.measurementId);
      if (existing) {
        const complexity = existing.roofGeometry
          ? detectRoofComplexity(existing.roofGeometry as Parameters<typeof detectRoofComplexity>[0])
          : { isComplex: false, suggestedWaste: 0.10, reason: "" };
        return res.json({ ...existing, complexity });
      }
    }

    // Reuse existing measurement if this job was already measured
    if (session.jobId) {
      const byJob = await storage.getMeasurementByJobId(session.jobId);
      if (byJob) {
        await updateAddonSessionMeasurement(token, byJob.id);
        const complexity = byJob.roofGeometry
          ? detectRoofComplexity(byJob.roofGeometry as Parameters<typeof detectRoofComplexity>[0])
          : { isComplex: false, suggestedWaste: 0.10, reason: "" };
        return res.json({ ...byJob, complexity, cached: true });
      }
    }

    if (!session.address) {
      return res.status(400).json({ message: "No address on this job. Add a job address in ServiceM8 first." });
    }

    try {
      const solarData = await solarClient.getSolarMeasurement(session.address);
      const complexity = detectRoofComplexity(solarData.roofGeometry);
      const roofingBreakdown = calculateRoofingBreakdown(solarData.roofGeometry, complexity.suggestedWaste);

      const measurement = await storage.createMeasurement({
        address: session.address,
        jobId: session.jobId || null,
        totalSqFt: solarData.totalSqFt,
        pitchData: solarData.pitchData,
        diagramUrl: solarData.diagramUrl,
        roofGeometry: solarData.roofGeometry,
        roofingBreakdown,
        wasteFactor: complexity.suggestedWaste,
        imageryDate: solarData.imageryDate || null,
      });

      await updateAddonSessionMeasurement(token, measurement.id);
      res.json({ ...measurement, complexity });
    } catch (err) {
      console.error("Addon measure error:", err);
      const msg = err instanceof Error ? err.message : "Measurement failed";
      res.status(500).json({ message: msg });
    }
  });

  // ── ServiceM8 Addon: Recalculate with new waste factor ───────────────────
  app.post("/api/sm8/recalculate", async (req, res) => {
    const schema = z.object({
      token: z.string(),
      wasteFactor: z.number().min(0.05).max(0.30),
    });
    try {
      const { token, wasteFactor } = schema.parse(req.body);
      const session = await getAddonSession(token);
      if (!session || !session.measurementId) {
        return res.status(401).json({ message: "Session expired" });
      }
      const measurement = await storage.getMeasurement(session.measurementId);
      if (!measurement || !measurement.roofGeometry || !measurement.roofingBreakdown) {
        return res.status(404).json({ message: "Measurement not found" });
      }

      const { recalculateWithWaste } = await import("./roofingCalc");
      const existingBreakdown = measurement.roofingBreakdown as import("@shared/schema").RoofingBreakdown;
      const newBreakdown = recalculateWithWaste(existingBreakdown, wasteFactor);

      const updated = await storage.updateMeasurement(session.measurementId, {
        roofingBreakdown: newBreakdown,
        wasteFactor,
      });

      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Recalculation failed" });
    }
  });

  // ── ServiceM8 Addon: Post PDF to job diary ───────────────────────────────
  app.post("/api/sm8/diary", async (req, res) => {
    const schema = z.object({ token: z.string(), pdfBase64: z.string().min(1) });
    const { token, pdfBase64 } = schema.parse(req.body);

    const session = await getAddonSession(token);
    if (!session) {
      return res.status(401).json({ message: "Session expired. Please close this window and try again." });
    }
    if (!session.jobId) {
      return res.status(400).json({ message: "No job ID in session" });
    }
    if (!session.sm8AccessToken) {
      return res.status(503).json({ message: "No ServiceM8 access token available" });
    }

    try {
      const pdfBuffer = Buffer.from(pdfBase64, "base64");
      const filename = `Skywalk-${session.jobId}-${Date.now()}.pdf`;
      const boundary = `----FormBoundary${Date.now()}`;
      const fields = [
        { name: "related_object", value: "job" },
        { name: "related_object_uuid", value: session.jobId },
        { name: "active", value: "1" },
        { name: "file_type", value: ".pdf" },
      ];
      const parts: Buffer[] = [];
      for (const f of fields) {
        parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${f.name}"\r\n\r\n${f.value}\r\n`));
      }
      parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: application/pdf\r\n\r\n`));
      parts.push(pdfBuffer);
      parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
      const body = Buffer.concat(parts);

      const sm8Res = await fetch("https://api.servicem8.com/api_1.0/attachments.json", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.sm8AccessToken}`,
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
        },
        body,
      });
      if (!sm8Res.ok) {
        const text = await sm8Res.text();
        throw new Error(`ServiceM8 returned ${sm8Res.status}: ${text.slice(0, 200)}`);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error("Addon diary post error:", err);
      const msg = err instanceof Error ? err.message : "Failed to post to diary";
      res.status(500).json({ message: msg });
    }
  });

  // ── ServiceM8 Addon: Create SM8 Quote with line items ────────────────────
  app.post("/api/sm8/quote", async (req, res) => {
    const schema = z.object({ token: z.string() });
    const { token } = schema.parse(req.body);

    const session = await getAddonSession(token);
    if (!session) {
      return res.status(401).json({ message: "Session expired. Please close this window and try again." });
    }
    if (!session.jobId) {
      return res.status(400).json({ message: "No job ID in session" });
    }
    if (!session.sm8AccessToken) {
      return res.status(503).json({ message: "No ServiceM8 access token available" });
    }
    if (!session.measurementId) {
      return res.status(400).json({ message: "No measurement found. Please measure the roof first." });
    }

    const measurement = await storage.getMeasurement(session.measurementId);
    if (!measurement || !measurement.roofingBreakdown) {
      return res.status(404).json({ message: "Measurement not found" });
    }

    const breakdown = measurement.roofingBreakdown as import("@shared/schema").RoofingBreakdown;

    try {
      // 1. Create quote record
      const quoteRes = await fetch("https://api.servicem8.com/api_1.0/Quote.json", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.sm8AccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_uuid: session.jobId,
          status: "Pending",
          notes: `Roof measurement via Skywalk satellite data. Total area: ${measurement.totalSqFt.toLocaleString()} sq ft.`,
        }),
      });

      if (!quoteRes.ok) {
        const txt = await quoteRes.text();
        throw new Error(`Failed to create SM8 quote: ${quoteRes.status} ${txt.slice(0, 150)}`);
      }

      const quoteUUID = quoteRes.headers.get("x-record-uuid");
      if (!quoteUUID) {
        throw new Error("ServiceM8 did not return a quote UUID");
      }

      // 2. Add line items
      const lineItems: Array<{ name: string; quantity: number; unit: string }> = [
        { name: "Shingles (incl. waste)", quantity: breakdown.shingleSquaresWithWaste, unit: "Squares" },
        { name: "Underlayment", quantity: breakdown.shingleSquares, unit: "Squares" },
        { name: "Ridge & Hip Cap", quantity: breakdown.ridgeHipLinFt, unit: "Lin ft" },
        { name: "Drip Edge", quantity: breakdown.dripEdgeLinFt, unit: "Lin ft" },
        { name: "Starter Shingles", quantity: breakdown.starterLinFt, unit: "Lin ft" },
      ];
      if (breakdown.stepFlashingLinFt > 0) {
        lineItems.push({ name: "Step Flashing", quantity: breakdown.stepFlashingLinFt, unit: "Lin ft" });
      }
      if (Array.isArray(breakdown.pipeBoots)) {
        for (const boot of breakdown.pipeBoots) {
          if (boot.quantity > 0) {
            lineItems.push({ name: `Pipe Boot ${boot.size}`, quantity: boot.quantity, unit: "Each" });
          }
        }
      }

      for (const item of lineItems) {
        await fetch("https://api.servicem8.com/api_1.0/QuoteLineItem.json", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.sm8AccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quote_uuid: quoteUUID,
            name: item.name,
            description: `${item.quantity} ${item.unit}`,
            quantity: item.quantity,
            unit_price: 0,
            unit_cost: 0,
          }),
        });
      }

      res.json({ ok: true, quoteUUID });
    } catch (err) {
      console.error("SM8 quote creation error:", err);
      const msg = err instanceof Error ? err.message : "Failed to create quote";
      res.status(500).json({ message: msg });
    }
  });

  // ── ServiceM8 Addon: Manual measurement override ─────────────────────────
  app.post("/api/sm8/override", async (req, res) => {
    const schema = z.object({
      token: z.string(),
      overrides: z.object({
        totalSqFt: z.number().positive().optional(),
        ridgeHipLinFt: z.number().min(0).optional(),
        dripEdgeLinFt: z.number().min(0).optional(),
        stepFlashingLinFt: z.number().min(0).optional(),
      }),
    });

    try {
      const { token, overrides } = schema.parse(req.body);
      const session = await getAddonSession(token);
      if (!session || !session.measurementId) {
        return res.status(401).json({ message: "Session expired" });
      }

      const measurement = await storage.getMeasurement(session.measurementId);
      if (!measurement || !measurement.roofGeometry || !measurement.roofingBreakdown) {
        return res.status(404).json({ message: "Measurement not found" });
      }

      const existingBreakdown = measurement.roofingBreakdown as import("@shared/schema").RoofingBreakdown;
      const geometry = measurement.roofGeometry as import("@shared/schema").RoofGeometry;

      // Build overridden geometry by scaling or replacing values
      const origTotal = geometry.totalAreaSqFt || measurement.totalSqFt;
      const newTotal = overrides.totalSqFt ?? origTotal;
      const scaleFactor = origTotal > 0 ? newTotal / origTotal : 1;

      // If ridgeHipLinFt is given, split it proportionally between ridge and hip
      const origRidgeHip = geometry.ridgeLinFt + geometry.hipLinFt;
      const newRidgeHip = overrides.ridgeHipLinFt ?? origRidgeHip;
      const ridgeFraction = origRidgeHip > 0 ? geometry.ridgeLinFt / origRidgeHip : 0.5;

      const overriddenGeometry: import("@shared/schema").RoofGeometry = {
        segments: geometry.segments.map((s) => ({
          ...s,
          areaSqFt: Math.round(s.areaSqFt * scaleFactor),
        })),
        totalAreaSqFt: Math.round(newTotal),
        ridgeLinFt: Math.round(newRidgeHip * ridgeFraction),
        hipLinFt: Math.round(newRidgeHip * (1 - ridgeFraction)),
        valleyLinFt: geometry.valleyLinFt ?? 0,
        eavePerimeterLinFt: overrides.dripEdgeLinFt ?? geometry.eavePerimeterLinFt,
        rakeLinFt: geometry.rakeLinFt ?? 0,
        wallIntersectionLinFt: overrides.stepFlashingLinFt ?? geometry.wallIntersectionLinFt,
      };

      const { calculateRoofingBreakdown } = await import("./roofingCalc");
      const newBreakdown = calculateRoofingBreakdown(overriddenGeometry, existingBreakdown.wasteFactor);

      const updated = await storage.updateMeasurement(session.measurementId, {
        totalSqFt: Math.round(newTotal),
        roofGeometry: overriddenGeometry,
        roofingBreakdown: newBreakdown,
      });

      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Override failed" });
    }
  });

  // ── Company Settings ──────────────────────────────────────────────────────
  app.get("/api/settings/company", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const settings = await storage.getCompanySettings();
    res.json(settings ?? { companyName: "", phone: "", abn: "", licenseNumber: "", contactEmail: "", logoUrl: "", brandColor: "" });
  });

  app.put("/api/settings/company", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? await getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const schema = z.object({
      companyName: z.string().max(100).optional(),
      phone: z.string().max(30).optional(),
      abn: z.string().max(20).optional(),
      licenseNumber: z.string().max(50).optional(),
      contactEmail: z.string().email().or(z.literal("")).optional(),
      brandColor: z.string().max(20).regex(/^(#[0-9a-fA-F]{6})?$/, "Invalid color format").optional(),
      logoUrl: z.string().max(700000).refine(
        (v) => !v || v === "" || /^data:image\/(png|jpe?g|webp);base64,/.test(v),
        "Logo must be a PNG, JPEG, or WebP image"
      ).optional(),
    });

    try {
      const input = schema.parse(req.body);
      const updated = await storage.upsertCompanySettings(input);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(500).json({ message: "Failed to save settings" });
    }
  });

  app.get("/api/public/company", async (_req, res) => {
    const settings = await storage.getCompanySettings();
    const base = settings ?? { companyName: "", phone: "", abn: "", licenseNumber: "", contactEmail: "" };
    const { logoUrl: _l, brandColor: _b, ...publicFields } = base as Record<string, unknown>;
    res.json(publicFields);
  });

  app.get("/api/public/google-places-key", (_req, res) => {
    const key = process.env.GOOGLE_PLACES_BROWSER_KEY || process.env.GOOGLE_API_KEY || "";
    res.json({ key });
  });

  app.get("/api/public/geocode", async (req, res) => {
    const address = req.query.address as string;
    if (!address || typeof address !== "string" || address.trim().length === 0) {
      return res.status(400).json({ message: "Address is required" });
    }
    try {
      const coords = await solarClient.geocodeAddress(address.trim());
      if (!coords) {
        return res.status(404).json({ message: "Could not geocode address" });
      }
      res.json(coords);
    } catch (err) {
      console.error("Geocode endpoint error:", err);
      res.status(500).json({ message: "Geocoding failed" });
    }
  });

  // ── Public Shared Report ────────────────────────────────────────────────────
  app.get("/api/public/report/:token", async (req, res) => {
    try {
      const measurement = await storage.getMeasurementByShareToken(req.params.token);
      if (!measurement) {
        return res.status(404).json({ message: "Report not found" });
      }
      res.json(measurement);
    } catch (err) {
      console.error("Shared report lookup error:", err);
      res.status(500).json({ message: "Failed to retrieve report" });
    }
  });

  // ── Referral code validation ────────────────────────────────────────────────
  app.get("/api/public/referral/validate", async (req, res) => {
    try {
      const code = (req.query.code as string || "").trim().toUpperCase();
      if (!code) {
        return res.status(400).json({ valid: false, message: "No code provided" });
      }
      const referral = await storage.getReferralCodeByCode(code);
      if (!referral) {
        return res.json({ valid: false, message: "Invalid referral code" });
      }
      return res.json({ valid: true, discount: 1000, newPrice: 4000 });
    } catch (err) {
      console.error("Referral validation error:", err);
      res.status(500).json({ valid: false, message: "Validation failed" });
    }
  });

  // ── Public Roof Measurement Purchase Flow ──────────────────────────────────
  // Step 1: Create checkout session — user provides email + address, gets redirected to Stripe
  const PRICING_PACKAGES: Record<string, { quantity: number; priceInCents: number; label: string }> = {
    "1": { quantity: 1, priceInCents: 5000, label: "1 Roof Measurement Report" },
    "3": { quantity: 3, priceInCents: 12000, label: "3-Pack Roof Measurement Reports" },
    "5": { quantity: 5, priceInCents: 20000, label: "5-Pack Roof Measurement Reports" },
  };

  app.get("/api/public/credits", async (req, res) => {
    const email = req.query.email as string;
    if (!email) return res.status(400).json({ message: "Email required" });
    try {
      const available = await storage.getAvailableCredits(email);
      res.json({ credits: available });
    } catch (err) {
      console.error("Credits check error:", err);
      res.status(500).json({ message: "Failed to check credits" });
    }
  });

  app.post("/api/public/redeem-credit", async (req, res) => {
    const redeemSchema = z.object({
      email: z.string().email(),
      address: z.string().min(5),
      referralCode: z.string().optional(),
    });

    try {
      const { email, address } = redeemSchema.parse(req.body);
      const available = await storage.getAvailableCredits(email);
      if (available <= 0) {
        return res.status(400).json({ message: "No credits available" });
      }

      const usedCredit = await storage.useCredit(email);
      if (!usedCredit) {
        return res.status(400).json({ message: "No credits available" });
      }

      const accessToken = crypto.randomBytes(24).toString("hex");

      try {
        const solarData = await solarClient.getSolarMeasurement(address);
        const roofingBreakdown = calculateRoofingBreakdown(solarData.roofGeometry);
        const measurement = await storage.createMeasurement({
          address,
          totalSqFt: solarData.totalSqFt,
          pitchData: solarData.pitchData,
          diagramUrl: solarData.diagramUrl,
          roofGeometry: solarData.roofGeometry,
          roofingBreakdown,
          imageryDate: solarData.imageryDate || null,
        });

        await storage.createRoofPurchase({
          email,
          address,
          stripeSessionId: `credit-redemption-${Date.now()}`,
          stripePaymentStatus: "paid",
          accessToken,
          measurementId: measurement.id,
        });

        const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
        const emailBase = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;
        if (measurement.shareToken) {
          const shareUrl = `${emailBase}/report/${measurement.shareToken}`;
          const company = await storage.getCompanySettings();
          import("./email").then(({ sendReportEmail }) => {
            sendReportEmail(email, measurement, shareUrl, company).catch(console.error);
          });
        }

        res.json({ token: accessToken, redirectUrl: `/roof/success?token=${accessToken}` });
      } catch (measurementErr) {
        await storage.restoreCredit(usedCredit.id);
        throw measurementErr;
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Credit redemption error:", err);
      res.status(500).json({ message: "Failed to redeem credit" });
    }
  });

  app.post("/api/public/checkout", async (req, res) => {
    const checkoutSchema = z.object({
      email: z.string().email(),
      address: z.string().min(5),
      packageSize: z.enum(["1", "3", "5"]).default("1"),
      referralCode: z.string().optional(),
    });

    try {
      const { email, address, packageSize, referralCode } = checkoutSchema.parse(req.body);
      const pkg = PRICING_PACKAGES[packageSize];
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();

      let unitAmount = 5000;
      let validatedReferralCode: string | null = null;

      if (referralCode) {
        const code = referralCode.trim().toUpperCase();
        const referral = await storage.getReferralCodeByCode(code);
        if (referral) {
          if (referral.ownerEmail.toLowerCase() === email.toLowerCase()) {
            return res.status(400).json({ message: "You cannot use your own referral code" });
          }
          unitAmount = 4000;
          validatedReferralCode = code;
        }
      }

      const accessToken = crypto.randomBytes(24).toString("hex");
      const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
      const base = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;

      const baseDescription = packageSize === "1"
        ? `Satellite roof measurement for: ${address}`
        : `${pkg.quantity}-pack roof measurement reports (first report: ${address})`;
      const description = validatedReferralCode
        ? `${baseDescription} (Referral discount applied)`
        : baseDescription;

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        customer_email: email,
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: validatedReferralCode && packageSize === "1" ? unitAmount : pkg.priceInCents,
              product_data: {
                name: pkg.label,
                description,
              },
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${base}/roof/success?token=${accessToken}`,
        cancel_url: `${base}/roof?cancelled=true`,
        metadata: {
          address,
          accessToken,
          packageSize,
          packageQuantity: String(pkg.quantity),
          ...(validatedReferralCode ? { referralCode: validatedReferralCode } : {}),
        },
      });

      await storage.createRoofPurchase({
        email,
        address,
        stripeSessionId: session.id,
        stripePaymentStatus: "pending",
        accessToken,
        referralCode: validatedReferralCode,
      });

      res.json({ url: session.url });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Checkout error:", err);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // Step 2: After payment, frontend hits this to get measurement result
  app.get("/api/public/purchase/:token", async (req, res) => {
    try {
      const purchase = await storage.getRoofPurchaseByAccessToken(req.params.token);
      if (!purchase) {
        return res.status(404).json({ message: "Purchase not found" });
      }

      const safePurchase = { email: purchase.email, address: purchase.address, stripePaymentStatus: purchase.stripePaymentStatus };

      if (purchase.stripePaymentStatus === "paid" && purchase.measurementId) {
        const measurement = await storage.getMeasurement(purchase.measurementId);
        const existingReferral = await storage.getReferralCodeByEmail(purchase.email.toLowerCase());
        return res.json({ status: "complete", purchase: safePurchase, measurement, referralCode: existingReferral?.code });
      }

      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(purchase.stripeSessionId);

      if (session.payment_status === "paid" && purchase.stripePaymentStatus !== "paid") {
        await storage.updateRoofPurchase(purchase.id, { stripePaymentStatus: "paid" });

        const packageSize = session.metadata?.packageSize || "1";
        const packageQuantity = parseInt(session.metadata?.packageQuantity || "1", 10);
        if (packageQuantity > 1) {
          const extraCredits = packageQuantity - 1;
          await storage.createReportCredit({
            email: purchase.email,
            totalCredits: extraCredits,
            usedCredits: 0,
            packageType: `${packageQuantity}-pack`,
            stripeSessionId: session.id,
          });
        }

        if (purchase.referralCode) {
          await storage.incrementReferralUses(purchase.referralCode, 1000);
        }

        let existingReferral = await storage.getReferralCodeByEmail(purchase.email.toLowerCase());
        if (!existingReferral) {
          const namePart = purchase.email.split("@")[0].replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 4) || "USER";
          for (let attempt = 0; attempt < 5; attempt++) {
            const numPart = Math.floor(1000 + Math.random() * 9000);
            const code = `${namePart}-${numPart}`;
            try {
              existingReferral = await storage.createReferralCode({
                code,
                ownerEmail: purchase.email.toLowerCase(),
              });
              break;
            } catch (err: any) {
              if (attempt === 4 || !err?.message?.includes("unique")) {
                console.error("Failed to generate referral code:", err);
                break;
              }
            }
          }
        }

        if (!purchase.measurementId) {
          const solarData = await solarClient.getSolarMeasurement(purchase.address);
          const roofingBreakdown = calculateRoofingBreakdown(solarData.roofGeometry);
          const measurement = await storage.createMeasurement({
            address: purchase.address,
            totalSqFt: solarData.totalSqFt,
            pitchData: solarData.pitchData,
            diagramUrl: solarData.diagramUrl,
            roofGeometry: solarData.roofGeometry,
            roofingBreakdown,
            imageryDate: solarData.imageryDate || null,
          });
          await storage.updateRoofPurchase(purchase.id, { measurementId: measurement.id });

          const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
          const emailBase = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;
          if (measurement.shareToken) {
            const shareUrl = `${emailBase}/report/${measurement.shareToken}`;
            const company = await storage.getCompanySettings();
            import("./email").then(({ sendReportEmail }) => {
              sendReportEmail(purchase.email, measurement, shareUrl, company).catch(console.error);
            });
          }

          return res.json({
            status: "complete",
            purchase: { ...safePurchase, stripePaymentStatus: "paid" },
            measurement,
            referralCode: existingReferral?.code,
          });
        }

        const measurement = purchase.measurementId ? await storage.getMeasurement(purchase.measurementId) : null;
        return res.json({
          status: "complete",
          purchase: { ...safePurchase, stripePaymentStatus: "paid" },
          measurement,
          referralCode: existingReferral?.code,
        });
      }

      if (session.payment_status !== "paid") {
        return res.json({ status: "pending", purchase: safePurchase });
      }

      return res.json({ status: "pending", purchase: safePurchase });
    } catch (err) {
      console.error("Purchase lookup error:", err);
      res.status(500).json({ message: "Failed to retrieve purchase" });
    }
  });

  const emailRateLimits = new Map<string, { count: number; resetAt: number }>();
  function checkEmailRateLimit(key: string, maxPerWindow: number = 3, windowMs: number = 60 * 60 * 1000): boolean {
    const now = Date.now();
    const entry = emailRateLimits.get(key);
    if (!entry || now > entry.resetAt) {
      emailRateLimits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= maxPerWindow) return false;
    entry.count++;
    return true;
  }

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  app.post("/api/public/resend-report-email", async (req, res) => {
    try {
      const { token } = req.body;
      if (!token || typeof token !== "string") {
        return res.status(400).json({ message: "Missing purchase token" });
      }

      const ip = req.ip || "unknown";
      if (!checkEmailRateLimit(`resend:${token}`) || !checkEmailRateLimit(`resend-ip:${ip}`, 5)) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }

      const purchase = await storage.getRoofPurchaseByAccessToken(token);
      if (!purchase || !purchase.measurementId) {
        return res.status(404).json({ message: "Purchase not found" });
      }

      const measurement = await storage.getMeasurement(purchase.measurementId);
      if (!measurement || !measurement.shareToken) {
        return res.status(404).json({ message: "Measurement not found" });
      }

      const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
      const emailBase = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;
      const shareUrl = `${emailBase}/report/${measurement.shareToken}`;
      const company = await storage.getCompanySettings();

      const { sendReportEmail } = await import("./email");
      const sent = await sendReportEmail(purchase.email, measurement, shareUrl, company);

      if (!sent) {
        return res.status(500).json({ message: "Failed to send email" });
      }

      res.json({ success: true });
    } catch (err) {
      console.error("Resend report email error:", err);
      res.status(500).json({ message: "Failed to resend email" });
    }
  });

  app.post("/api/public/email-shared-report", async (req, res) => {
    try {
      const { shareToken, email: rawEmail } = req.body;
      if (!shareToken || typeof shareToken !== "string") {
        return res.status(400).json({ message: "Missing share token" });
      }
      const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
      if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
        return res.status(400).json({ message: "Invalid email address" });
      }

      const ip = req.ip || "unknown";
      if (!checkEmailRateLimit(`share:${shareToken}`) || !checkEmailRateLimit(`share-ip:${ip}`, 5)) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }

      const measurement = await storage.getMeasurementByShareToken(shareToken);
      if (!measurement) {
        return res.status(404).json({ message: "Report not found" });
      }

      const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
      const emailBase = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;
      const shareUrl = `${emailBase}/report/${measurement.shareToken}`;
      const company = await storage.getCompanySettings();

      const { sendReportEmail } = await import("./email");
      const sent = await sendReportEmail(email, measurement, shareUrl, company);

      if (!sent) {
        return res.status(500).json({ message: "Failed to send email" });
      }

      res.json({ success: true });
    } catch (err) {
      console.error("Email shared report error:", err);
      res.status(500).json({ message: "Failed to send email" });
    }
  });

  // Public: Get Stripe publishable key for frontend
  app.get("/api/public/stripe-key", async (_req, res) => {
    try {
      const { getStripePublishableKey } = await import("./stripeClient");
      const key = await getStripePublishableKey();
      res.json({ publishableKey: key });
    } catch {
      res.status(500).json({ message: "Stripe not configured" });
    }
  });

  // ── Subscription Management Routes ──────────────────────────────────────

  app.get("/api/subscription", async (req, res) => {
    const sessionToken = req.cookies?.session;
    if (!sessionToken) return res.status(401).json({ message: "Not authenticated" });
    const [session] = await db.select().from(authSessions).where(eq(authSessions.id, sessionToken));
    if (!session || session.expiresAt < Date.now()) return res.status(401).json({ message: "Session expired" });

    const sub = await storage.getSubscriptionByUserId(session.userId);
    if (!sub) return res.json({ subscription: null, plans: SUBSCRIPTION_PLANS });
    res.json({ subscription: sub, plans: SUBSCRIPTION_PLANS });
  });

  app.get("/api/subscription/plans", (_req, res) => {
    res.json({ plans: SUBSCRIPTION_PLANS });
  });

  app.post("/api/subscription/checkout", async (req, res) => {
    const sessionToken = req.cookies?.session;
    if (!sessionToken) return res.status(401).json({ message: "Not authenticated" });
    const [session] = await db.select().from(authSessions).where(eq(authSessions.id, sessionToken));
    if (!session || session.expiresAt < Date.now()) return res.status(401).json({ message: "Session expired" });

    const user = await storage.getUserById(session.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const schema = z.object({ planId: z.enum(["starter", "professional", "business", "enterprise"]) });
    try {
      const { planId } = schema.parse(req.body);
      const plan = SUBSCRIPTION_PLANS[planId];

      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();

      const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
      const base = domain ? `https://${domain}` : `${req.protocol}://${req.get("host")}`;

      const checkoutSession = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        customer_email: user.email,
        mode: "subscription",
        line_items: [{
          price_data: {
            currency: "usd",
            recurring: { interval: "month" },
            unit_amount: plan.priceMonthly * 100,
            product_data: {
              name: `Skywalk ${plan.name} Plan`,
              description: `${plan.reportsPerMonth} roof measurement reports per month`,
            },
          },
          quantity: 1,
        }],
        metadata: {
          userId: String(user.id),
          planId,
          reportsLimit: String(plan.reportsPerMonth),
        },
        success_url: `${base}/account?subscription=success`,
        cancel_url: `${base}/account?subscription=cancelled`,
      });

      res.json({ url: checkoutSession.url });
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      console.error("Subscription checkout error:", err);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  app.post("/api/subscription/activate", async (req, res) => {
    const sessionToken = req.cookies?.session;
    if (!sessionToken) return res.status(401).json({ message: "Not authenticated" });
    const [session] = await db.select().from(authSessions).where(eq(authSessions.id, sessionToken));
    if (!session || session.expiresAt < Date.now()) return res.status(401).json({ message: "Session expired" });

    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ message: "Session ID required" });

    try {
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();
      const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);

      if (checkoutSession.payment_status !== "paid") {
        return res.status(400).json({ message: "Payment not completed" });
      }

      const planId = checkoutSession.metadata?.planId as SubscriptionPlanId;
      const reportsLimit = parseInt(checkoutSession.metadata?.reportsLimit || "10");

      const existingSub = await storage.getSubscriptionByUserId(session.userId);
      if (existingSub) {
        await storage.updateSubscription(existingSub.id, { status: "cancelled" });
      }

      const sub = await storage.createSubscription({
        userId: session.userId,
        planId,
        stripeSubscriptionId: checkoutSession.subscription as string,
        stripeCustomerId: checkoutSession.customer as string,
        status: "active",
        reportsUsed: 0,
        reportsLimit,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      await storage.updateUser(session.userId, {
        measurementsLimit: reportsLimit,
        measurementsUsed: 0,
      });

      res.json({ subscription: sub });
    } catch (err) {
      console.error("Subscription activation error:", err);
      res.status(500).json({ message: "Failed to activate subscription" });
    }
  });

  app.post("/api/subscription/cancel", async (req, res) => {
    const sessionToken = req.cookies?.session;
    if (!sessionToken) return res.status(401).json({ message: "Not authenticated" });
    const [session] = await db.select().from(authSessions).where(eq(authSessions.id, sessionToken));
    if (!session || session.expiresAt < Date.now()) return res.status(401).json({ message: "Session expired" });

    try {
      const sub = await storage.getSubscriptionByUserId(session.userId);
      if (!sub) return res.status(404).json({ message: "No active subscription" });

      if (sub.stripeSubscriptionId) {
        const { getUncachableStripeClient } = await import("./stripeClient");
        const stripe = await getUncachableStripeClient();
        await stripe.subscriptions.update(sub.stripeSubscriptionId, {
          cancel_at_period_end: true,
        });
      }

      await storage.updateSubscription(sub.id, { cancelAtPeriodEnd: 1 });
      res.json({ message: "Subscription will cancel at end of billing period" });
    } catch (err) {
      console.error("Subscription cancel error:", err);
      res.status(500).json({ message: "Failed to cancel subscription" });
    }
  });

  app.get("/api/certainteed/products", async (_req, res) => {
    const { CERTAINTEED_PRODUCTS } = await import("@shared/schema");
    res.json({ products: CERTAINTEED_PRODUCTS });
  });

  return httpServer;
}

