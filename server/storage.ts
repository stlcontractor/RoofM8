import { db } from "./db";
import {
  measurements,
  users,
  type Measurement,
  type User
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getMeasurements(): Promise<Measurement[]>;
  getMeasurement(id: number): Promise<Measurement | undefined>;
  createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement>;
  
  getUserByServiceM8Id(servicem8UserId: string): Promise<User | undefined>;
  createOrUpdateUser(user: typeof users.$inferInsert): Promise<User>;
  getUserById(id: number): Promise<User | undefined>;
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

  async getUserByServiceM8Id(servicem8UserId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.servicem8UserId, servicem8UserId));
    return user;
  }

  async getUserById(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async createOrUpdateUser(user: typeof users.$inferInsert): Promise<User> {
    if (user.servicem8UserId) {
      const existing = await this.getUserByServiceM8Id(user.servicem8UserId);
      if (existing) {
        const [updated] = await db.update(users).set(user).where(eq(users.id, existing.id)).returning();
        return updated;
      }
    }
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }
}

export const storage = new DatabaseStorage();