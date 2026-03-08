import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get(api.measurements.list.path, async (req, res) => {
    const data = await storage.getMeasurements();
    res.json(data);
  });

  app.get(api.measurements.get.path, async (req, res) => {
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
    try {
      const input = api.measurements.create.input.parse(req.body);
      
      // Simulate calling Google Solar API to get roof dimensions and pitch
      // In a real application, you would connect to the actual Google Solar API here
      const simulatedSqFt = Math.floor(Math.random() * 2000) + 1500; // Random between 1500 - 3500 sq ft
      const simulatedPitchData = [
        { side: "North", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "South", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "East", pitch: Math.floor(Math.random() * 20) + 10 },
        { side: "West", pitch: Math.floor(Math.random() * 20) + 10 },
      ];
      // Generate a mock diagram image URL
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

  // Optional: Seed initial mock data so the dashboard isn't empty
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

  // Call the seed function when server starts
  seedDatabase().catch(console.error);

  return httpServer;
}