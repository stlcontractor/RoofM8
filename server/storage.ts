import { db } from "./db";
import {
  measurements,
  type Measurement
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getMeasurements(): Promise<Measurement[]>;
  getMeasurement(id: number): Promise<Measurement | undefined>;
  createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement>;
}

export class DatabaseStorage implements IStorage {
  async getMeasurements(): Promise<Measurement[]> {
    return await db.select().from(measurements).orderBy(measurements.id);
  }
  
  async getMeasurement(id: number): Promise<Measurement | undefined> {
    const [measurement] = await db.select().from(measurements).where(eq(measurements.id, id));
    return measurement;
  }

  async createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement> {
    const [newMeasurement] = await db.insert(measurements).values(measurement).returning();
    return newMeasurement;
  }
}

export const storage = new DatabaseStorage();