import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { solarClient } from "./solar";
import { z } from "zod";
import crypto from "crypto";

const SESSION_TIMEOUT = 7 * 24 * 60 * 60 * 1000; // 7 days

// Simple in-memory session store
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
  
  // Auth routes
  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { username, password } = api.auth.login.input.parse(req.body);
      
      const user = await storage.getUserByUsername(username);
      if (!user || user.password !== hashPassword(password)) {
        return res.status(401).json({ message: "Invalid username or password" });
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

  // Measurement routes with auth and subscription check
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

    // Check measurement limit
    if (user.measurementsUsed >= user.measurementsLimit) {
      return res.status(403).json({ 
        message: `Measurement limit reached. You have used ${user.measurementsUsed}/${user.measurementsLimit} measurements. Please upgrade your plan.` 
      });
    }

    try {
      const input = api.measurements.create.input.parse(req.body);
      
      // Call Google Solar API to get real roof measurements
      const solarData = await solarClient.getSolarMeasurement(input.address);

      const measurementData = {
        address: input.address,
        jobId: input.jobId || null,
        totalSqFt: solarData.totalSqFt,
        pitchData: solarData.pitchData,
        diagramUrl: solarData.diagramUrl
      };

      const newMeasurement = await storage.createMeasurement(measurementData);
      
      // Increment measurement count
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