import type { Express } from "express";
import type { Server } from "http";
import express from "express";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { solarClient } from "./solar";
import { calculateRoofingBreakdown } from "./roofingCalc";
import { pipeBootSchema } from "@shared/schema";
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
      const base = `${req.protocol}://${req.get("host")}`;

      const embedUrl = `${base}/embed?jobId=${encodeURIComponent(jobId)}&address=${encodeURIComponent(address)}`;
      res.json({ url: embedUrl });
    } catch (err) {
      console.error("ServiceM8 event handler error:", err);
      res.status(500).json({ message: "Event handling failed" });
    }
  });

  return httpServer;
}
