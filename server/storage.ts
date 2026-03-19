import { db } from "./db";
import {
  measurements,
  users,
  materialPrices,
  type Measurement,
  type User,
  type MaterialPrice,
  type RoofingBreakdown,
} from "@shared/schema";
import { eq, and } from "drizzle-orm";

export interface IStorage {
  // Measurements
  getMeasurements(): Promise<Measurement[]>;
  getMeasurement(id: number): Promise<Measurement | undefined>;
  getMeasurementByJobId(jobId: string): Promise<Measurement | undefined>;
  createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement>;
  updateMeasurement(id: number, updates: Partial<typeof measurements.$inferInsert>): Promise<Measurement | undefined>;
  updateMeasurementPipeBoots(id: number, pipeBoots: RoofingBreakdown["pipeBoots"]): Promise<Measurement | undefined>;

  // Users
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserById(id: number): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: typeof users.$inferInsert): Promise<User>;
  updateUser(id: number, updates: Partial<typeof users.$inferInsert>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;
  incrementMeasurementCount(userId: number): Promise<User>;

  // Material prices
  getMaterialPrices(): Promise<MaterialPrice[]>;
  upsertMaterialPrice(tier: string, material: string, pricePerUnit: number): Promise<void>;
  bulkUpsertPrices(rows: Array<{ tier: string; material: string; pricePerUnit: number }>): Promise<void>;
  getPricesLastUpdated(): Promise<Date | null>;
}

export class DatabaseStorage implements IStorage {
  // ── Measurements ────────────────────────────────────────────────────────
  async getMeasurements(): Promise<Measurement[]> {
    return await db.select().from(measurements).orderBy(measurements.id);
  }

  async getMeasurement(id: number): Promise<Measurement | undefined> {
    const [m] = await db.select().from(measurements).where(eq(measurements.id, id));
    return m;
  }

  async getMeasurementByJobId(jobId: string): Promise<Measurement | undefined> {
    const [m] = await db.select().from(measurements).where(eq(measurements.jobId, jobId));
    return m;
  }

  async createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement> {
    const [m] = await db.insert(measurements).values(measurement).returning();
    return m;
  }

  async updateMeasurement(id: number, updates: Partial<typeof measurements.$inferInsert>): Promise<Measurement | undefined> {
    const [m] = await db.update(measurements).set(updates).where(eq(measurements.id, id)).returning();
    return m;
  }

  async updateMeasurementPipeBoots(id: number, pipeBoots: RoofingBreakdown["pipeBoots"]): Promise<Measurement | undefined> {
    const existing = await this.getMeasurement(id);
    if (!existing || !existing.roofingBreakdown) return undefined;
    const breakdown = existing.roofingBreakdown as RoofingBreakdown;
    const [result] = await db
      .update(measurements)
      .set({ roofingBreakdown: { ...breakdown, pipeBoots } })
      .where(eq(measurements.id, id))
      .returning();
    return result;
  }

  // ── Users ────────────────────────────────────────────────────────────────
  async getUserByEmail(email: string): Promise<User | undefined> {
    const [u] = await db.select().from(users).where(eq(users.email, email));
    return u;
  }

  async getUserById(id: number): Promise<User | undefined> {
    const [u] = await db.select().from(users).where(eq(users.id, id));
    return u;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(users.id);
  }

  async createUser(user: typeof users.$inferInsert): Promise<User> {
    const [u] = await db.insert(users).values(user).returning();
    return u;
  }

  async updateUser(id: number, updates: Partial<typeof users.$inferInsert>): Promise<User | undefined> {
    const [u] = await db.update(users).set({ ...updates, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return u;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async incrementMeasurementCount(userId: number): Promise<User> {
    const user = await this.getUserById(userId);
    if (!user) throw new Error("User not found");
    const [u] = await db
      .update(users)
      .set({ measurementsUsed: (user.measurementsUsed ?? 0) + 1 })
      .where(eq(users.id, userId))
      .returning();
    return u;
  }

  // ── Material Prices ──────────────────────────────────────────────────────
  async getMaterialPrices(): Promise<MaterialPrice[]> {
    return await db.select().from(materialPrices).orderBy(materialPrices.tier, materialPrices.material);
  }

  async upsertMaterialPrice(tier: string, material: string, pricePerUnit: number): Promise<void> {
    const [existing] = await db
      .select()
      .from(materialPrices)
      .where(and(eq(materialPrices.tier, tier), eq(materialPrices.material, material)));

    if (existing) {
      await db
        .update(materialPrices)
        .set({ pricePerUnit, updatedAt: new Date() })
        .where(eq(materialPrices.id, existing.id));
    } else {
      await db.insert(materialPrices).values({ tier, material, pricePerUnit });
    }
  }

  async bulkUpsertPrices(rows: Array<{ tier: string; material: string; pricePerUnit: number }>): Promise<void> {
    for (const row of rows) {
      await this.upsertMaterialPrice(row.tier, row.material, row.pricePerUnit);
    }
  }

  async getPricesLastUpdated(): Promise<Date | null> {
    const rows = await db.select().from(materialPrices).orderBy(materialPrices.updatedAt);
    if (rows.length === 0) return null;
    const dates = rows.map((r) => r.updatedAt?.getTime() ?? 0);
    return new Date(Math.max(...dates));
  }
}

export const storage = new DatabaseStorage();
