import { db } from "./db";
import {
  measurements,
  users,
  type Measurement,
  type User,
  type RoofingBreakdown
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getMeasurements(): Promise<Measurement[]>;
  getMeasurement(id: number): Promise<Measurement | undefined>;
  createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement>;
  updateMeasurementPipeBoots(id: number, pipeBoots: RoofingBreakdown["pipeBoots"]): Promise<Measurement | undefined>;
  
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: typeof users.$inferInsert): Promise<User>;
  getUserById(id: number): Promise<User | undefined>;
  incrementMeasurementCount(userId: number): Promise<User>;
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

  async updateMeasurementPipeBoots(id: number, pipeBoots: RoofingBreakdown["pipeBoots"]): Promise<Measurement | undefined> {
    const existing = await this.getMeasurement(id);
    if (!existing || !existing.roofingBreakdown) return undefined;

    const breakdown = existing.roofingBreakdown as RoofingBreakdown;
    const updated = { ...breakdown, pipeBoots };

    const [result] = await db
      .update(measurements)
      .set({ roofingBreakdown: updated })
      .where(eq(measurements.id, id))
      .returning();
    return result;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserById(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async createUser(user: typeof users.$inferInsert): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async incrementMeasurementCount(userId: number): Promise<User> {
    const user = await this.getUserById(userId);
    if (!user) throw new Error("User not found");
    
    const [updated] = await db
      .update(users)
      .set({ measurementsUsed: user.measurementsUsed + 1 })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
