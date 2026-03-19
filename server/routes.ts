import type { Express } from "express";
import type { Server } from "http";
import express from "express";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { solarClient } from "./solar";
import { calculateRoofingBreakdown, calculateAllTierCosts, detectRoofComplexity } from "./roofingCalc";
import { pipeBootSchema, BASELINE_PRICES, MATERIAL_KEYS } from "@shared/schema";
import type { PricingTier } from "@shared/schema";
import { z } from "zod";
import crypto from "crypto";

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
// Stored in-memory; auto-expire after 1 hour.
const ADDON_SESSION_TIMEOUT = 60 * 60 * 1000; // 1 hour

interface AddonSession {
  jobId: string;
  address: string;
  sm8AccessToken: string;
  accountUUID: string;
  measurementId?: number; // set once measurement is complete
  expiresAt: number;
}
const addonSessions = new Map<string, AddonSession>();

function createAddonSession(
  jobId: string,
  address: string,
  sm8AccessToken: string,
  accountUUID: string,
): string {
  const token = crypto.randomBytes(24).toString("hex");
  addonSessions.set(token, {
    jobId,
    address,
    sm8AccessToken,
    accountUUID,
    expiresAt: Date.now() + ADDON_SESSION_TIMEOUT,
  });
  return token;
}

function getAddonSession(token: string): AddonSession | null {
  const session = addonSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    addonSessions.delete(token);
    return null;
  }
  return session;
}

// ── Auth Sessions ──────────────────────────────────────────────────────────
const SESSION_TIMEOUT = 7 * 24 * 60 * 60 * 1000; // 7 days

const sessions = new Map<string, { userId: number; createdAt: number }>();

function createSession(userId: number): string {
  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, { userId, createdAt: Date.now() });
  return sessionId;
}

function getSessionUser(sessionId: string): number | null {
  const session = sessions.get(sessionId);
  if (!session) return null;
  if (Date.now() - session.createdAt > SESSION_TIMEOUT) {
    sessions.delete(sessionId);
    return null;
  }
  return session.userId;
}

function deleteSession(sessionId: string): void {
  sessions.delete(sessionId);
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

      const sessionId = createSession(user.id);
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

    const userId = getSessionUser(sessionId);
    if (!userId) {
      return res.json(null);
    }

    const user = await storage.getUserById(userId);
    res.json(user ? sanitizeUser(user as unknown as Record<string, unknown>) : null);
  });

  app.post(api.auth.logout.path, (req, res) => {
    const sessionId = req.cookies.session;
    if (sessionId) {
      deleteSession(sessionId);
    }
    res.clearCookie("session");
    res.json({ message: "Logged out successfully" });
  });

  app.get(api.measurements.list.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    const data = await storage.getMeasurements();
    res.json(data);
  });

  app.get(api.measurements.get.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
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
    res.json(data);
  });

  app.post(api.measurements.create.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await storage.getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    if (user.measurementsUsed >= user.measurementsLimit) {
      return res.status(403).json({ 
        message: `Measurement limit reached. You have used ${user.measurementsUsed}/${user.measurementsLimit} measurements. Please upgrade your plan.` 
      });
    }

    try {
      const input = api.measurements.create.input.parse(req.body);
      
      const solarData = await solarClient.getSolarMeasurement(input.address);

      const roofingBreakdown = calculateRoofingBreakdown(solarData.roofGeometry);

      const measurementData = {
        address: input.address,
        jobId: input.jobId || null,
        totalSqFt: solarData.totalSqFt,
        pitchData: solarData.pitchData,
        diagramUrl: solarData.diagramUrl,
        roofGeometry: solarData.roofGeometry,
        roofingBreakdown,
      };

      const newMeasurement = await storage.createMeasurement(measurementData);
      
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
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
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
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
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
      });
    }
  }

  seedDatabase().catch(console.error);

  // ── Material Price Seeding + Quarterly Refresh ───────────────────────────
  const QUARTERLY_DAYS = 90;
  const QUARTERLY_INFLATION = 0.03;

  async function ensurePricesSeeded() {
    const existing = await storage.getMaterialPrices();
    if (existing.length === 0) {
      const rows: Array<{ tier: string; material: string; pricePerUnit: number }> = [];
      for (const [tier, mats] of Object.entries(BASELINE_PRICES)) {
        for (const [mat, price] of Object.entries(mats)) {
          rows.push({ tier, material: mat, pricePerUnit: price as number });
        }
      }
      await storage.bulkUpsertPrices(rows);
      console.log("[prices] Seeded 2025 baseline material prices");
      return;
    }
    const lastUpdated = await storage.getPricesLastUpdated();
    if (!lastUpdated) return;
    const daysSince = (Date.now() - lastUpdated.getTime()) / 86_400_000;
    if (daysSince >= QUARTERLY_DAYS) {
      const rows = existing.map((p) => ({
        tier: p.tier,
        material: p.material,
        pricePerUnit: Math.round(p.pricePerUnit * (1 + QUARTERLY_INFLATION) * 100) / 100,
      }));
      await storage.bulkUpsertPrices(rows);
      console.log(`[prices] Quarterly refresh: +${QUARTERLY_INFLATION * 100}% inflation applied`);
    }
  }

  ensurePricesSeeded().catch(console.error);

  // ── Material Prices API ──────────────────────────────────────────────────
  app.get("/api/prices", async (_req, res) => {
    const rows = await storage.getMaterialPrices();
    const lastUpdated = await storage.getPricesLastUpdated();
    const grouped: Record<string, Record<string, number>> = {};
    for (const row of rows) {
      if (!grouped[row.tier]) grouped[row.tier] = {};
      grouped[row.tier][row.material] = row.pricePerUnit;
    }
    res.json({ prices: grouped, lastUpdated });
  });

  app.put("/api/prices", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const schema = z.record(z.string(), z.record(z.string(), z.number().min(0)));
    try {
      const updates = schema.parse(req.body);
      const rows: Array<{ tier: string; material: string; pricePerUnit: number }> = [];
      for (const [tier, mats] of Object.entries(updates)) {
        for (const [mat, price] of Object.entries(mats)) {
          rows.push({ tier, material: mat, pricePerUnit: price });
        }
      }
      await storage.bulkUpsertPrices(rows);
      res.json({ ok: true });
    } catch {
      res.status(400).json({ message: "Invalid price data" });
    }
  });

  app.post("/api/admin/prices/refresh", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const existing = await storage.getMaterialPrices();
    if (existing.length === 0) return res.status(400).json({ message: "No prices to refresh" });
    const rows = existing.map((p) => ({
      tier: p.tier,
      material: p.material,
      pricePerUnit: Math.round(p.pricePerUnit * (1 + QUARTERLY_INFLATION) * 100) / 100,
    }));
    await storage.bulkUpsertPrices(rows);
    res.json({ ok: true, message: `Prices updated with ${QUARTERLY_INFLATION * 100}% inflation adjustment` });
  });

  // ── User Management API (Admin) ──────────────────────────────────────────
  app.get("/api/admin/users", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUserById(userId);
    if (!user || !user.isAdmin) return res.status(403).json({ message: "Admin access required" });
    const allUsers = await storage.getAllUsers();
    res.json(allUsers.map((u) => sanitizeUser(u as unknown as Record<string, unknown>)));
  });

  app.post("/api/admin/users", async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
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
    const userId = sessionId ? getSessionUser(sessionId) : null;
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
    const userId = sessionId ? getSessionUser(sessionId) : null;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const admin = await storage.getUserById(userId);
    if (!admin || !admin.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const targetId = Number(req.params.id);
    if (isNaN(targetId)) return res.status(400).json({ message: "Invalid ID" });
    if (targetId === userId) return res.status(400).json({ message: "Cannot delete your own account" });

    await storage.deleteUser(targetId);
    res.json({ ok: true });
  });

  // ── ServiceM8 Addon Manifest ────────────────────────────────────────────
  app.get("/manifest.json", (req, res) => {
    const base = `${req.protocol}://${req.get("host")}`;
    const manifest = {
      name: "RoofM8",
      version: "1.0",
      iconURL: `${base}/favicon.png`,
      supportURL: base,
      supportEmail: "support@roofm8.com",
      callbackURL: `${base}/api/sm8/event`,
      oauth: {
        scope: "read_jobs read_job_notes create_job_notes read_attachments create_attachments",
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

      const addonToken = createAddonSession(jobId, address, sm8AccessToken, accountUUID);
      const embedUrl = `${base}/embed?token=${addonToken}`;
      res.json({ url: embedUrl });
    } catch (err) {
      console.error("ServiceM8 event handler error:", err);
      res.status(500).json({ message: "Event handling failed" });
    }
  });

  // ── ServiceM8 Addon: Get session info ────────────────────────────────────
  app.get("/api/sm8/session/:token", (req, res) => {
    const session = getAddonSession(req.params.token);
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
    const session = getAddonSession(token);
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
        session.measurementId = byJob.id;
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
      const priceRows = await storage.getMaterialPrices();
      const costEstimates = calculateAllTierCosts(roofingBreakdown, priceRows);

      const measurement = await storage.createMeasurement({
        address: session.address,
        jobId: session.jobId || null,
        totalSqFt: solarData.totalSqFt,
        pitchData: solarData.pitchData,
        diagramUrl: solarData.diagramUrl,
        roofGeometry: solarData.roofGeometry,
        roofingBreakdown,
        wasteFactor: complexity.suggestedWaste,
        costEstimates,
      });

      session.measurementId = measurement.id;
      res.json({ ...measurement, complexity });
    } catch (err) {
      console.error("Addon measure error:", err);
      const msg = err instanceof Error ? err.message : "Measurement failed";
      res.status(500).json({ message: msg });
    }
  });

  // ── ServiceM8 Addon: Recalculate with tier/waste ──────────────────────────
  // Called when user changes waste factor or tier in the embed panel.
  app.post("/api/sm8/recalculate", async (req, res) => {
    const schema = z.object({
      token: z.string(),
      wasteFactor: z.number().min(0.05).max(0.30),
      tier: z.enum(["good", "better", "best"]),
    });
    try {
      const { token, wasteFactor, tier } = schema.parse(req.body);
      const session = getAddonSession(token);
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
      const priceRows = await storage.getMaterialPrices();
      const costEstimates = calculateAllTierCosts(newBreakdown, priceRows);

      const updated = await storage.updateMeasurement(session.measurementId, {
        roofingBreakdown: newBreakdown,
        wasteFactor,
        pricingTier: tier,
        costEstimates,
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

    const session = getAddonSession(token);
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
      const filename = `RoofM8-${session.jobId}-${Date.now()}.pdf`;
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

  return httpServer;
}
