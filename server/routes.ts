import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { servicem8Client } from "./servicem8";
import { z } from "zod";

const SESSION_TIMEOUT = 7 * 24 * 60 * 60 * 1000; // 7 days

// Simple in-memory session store (in production, use express-session with a database store)
const sessions = new Map<string, { userId: number; createdAt: number }>();

function createSession(userId: number): string {
  const sessionId = Math.random().toString(36).substring(7);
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

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Auth routes
  app.get(api.auth.login.path, (req, res) => {
    const state = Math.random().toString(36).substring(7);
    res.redirect(servicem8Client.getAuthorizationUrl(state));
  });

  app.get(api.auth.callback.path, async (req, res) => {
    try {
      const { code } = req.query;
      if (!code || typeof code !== "string") {
        return res.status(400).json({ message: "Missing authorization code" });
      }

      const tokenData = await servicem8Client.exchangeCodeForToken(code);
      
      // For now, create a mock user (in production, fetch actual user data from ServiceM8)
      const servicem8UserId = `servicem8_${Date.now()}`;
      const user = await storage.createOrUpdateUser({
        servicem8UserId,
        servicem8AccessToken: tokenData.accessToken,
        servicem8RefreshToken: tokenData.refreshToken,
        servicem8TokenExpiresAt: tokenData.expiresIn 
          ? new Date(Date.now() + tokenData.expiresIn * 1000)
          : null,
        email: null,
        name: "ServiceM8 User",
      });

      const sessionId = createSession(user.id);
      res.cookie("session", sessionId, { httpOnly: true, maxAge: SESSION_TIMEOUT });
      res.redirect("/");
    } catch (err) {
      console.error("OAuth callback error:", err);
      res.status(500).json({ message: "Authentication failed" });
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
    res.json(user || null);
  });

  app.post(api.auth.logout.path, (req, res) => {
    const sessionId = req.cookies.session;
    if (sessionId) {
      deleteSession(sessionId);
    }
    res.clearCookie("session");
    res.json({ message: "Logged out successfully" });
  });

  // Measurement routes with auth
  app.get(api.measurements.list.path, async (req, res) => {
    const sessionId = req.cookies.session;
    const userId = sessionId ? getSessionUser(sessionId) : null;
    
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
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

    try {
      const input = api.measurements.create.input.parse(req.body);
      
      // Simulate calling Google Solar API
      const simulatedSqFt = Math.floor(Math.random() * 2000) + 1500;
      const simulatedPitchData = [
        { side: "North", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "South", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "East", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "West", pitch: Math.floor(Math.random() * 20) + 10 },
      ];
      const simulatedDiagramUrl = `https://picsum.photos/seed/${Math.floor(Math.random()*1000)}/800/600`;

      const measurementData = {
        address: input.address,
        jobId: input.jobId || null,
        totalSqFt: simulatedSqFt,
        pitchData: simulatedPitchData,
        diagramUrl: simulatedDiagramUrl
      };

      const newMeasurement = await storage.createMeasurement(measurementData);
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

  async function seedDatabase() {
    const existingItems = await storage.getMeasurements();
    if (existingItems.length === 0) {
      await storage.createMeasurement({
        address: "123 Main St, Springfield",
        jobId: "JOB-1001",
        totalSqFt: 2450,
        pitchData: [
          { side: "North", pitch: 22 },
          { side: "South", pitch: 22 },
          { side: "East", pitch: 18 },
          { side: "West", pitch: 18 }
        ],
        diagramUrl: "https://picsum.photos/seed/1001/800/600"
      });
      await storage.createMeasurement({
        address: "456 Elm Ave, Shelbyville",
        jobId: "JOB-1002",
        totalSqFt: 3100,
        pitchData: [
          { side: "Front", pitch: 24 },
          { side: "Back", pitch: 24 }
        ],
        diagramUrl: "https://picsum.photos/seed/1002/800/600"
      });
    }
  }

  seedDatabase().catch(console.error);

  return httpServer;
}