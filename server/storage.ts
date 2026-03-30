import { db } from "./db";
import {
  measurements,
  users,
  companySettings,
  roofPurchases,
  type Measurement,
  type User,
  type RoofingBreakdown,
  type CompanySettings,
  type RoofPurchase,
} from "@shared/schema";
import { eq } from "drizzle-orm";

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

  // Company settings
  getCompanySettings(): Promise<CompanySettings | undefined>;
  upsertCompanySettings(settings: Partial<typeof companySettings.$inferInsert>): Promise<CompanySettings>;

  // Roof purchases (public pay-per-pull)
  createRoofPurchase(purchase: typeof roofPurchases.$inferInsert): Promise<RoofPurchase>;
  getRoofPurchaseByAccessToken(accessToken: string): Promise<RoofPurchase | undefined>;
  getRoofPurchaseByStripeSession(sessionId: string): Promise<RoofPurchase | undefined>;
  updateRoofPurchase(id: number, updates: Partial<typeof roofPurchases.$inferInsert>): Promise<RoofPurchase | undefined>;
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

  // ── Company settings ─────────────────────────────────────────────────────
  async getCompanySettings(): Promise<CompanySettings | undefined> {
    const [s] = await db.select().from(companySettings).where(eq(companySettings.id, 1));
    return s;
  }

  async upsertCompanySettings(settings: Partial<typeof companySettings.$inferInsert>): Promise<CompanySettings> {
    const existing = await this.getCompanySettings();
    if (existing) {
      const [updated] = await db
        .update(companySettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(companySettings.id, 1))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(companySettings)
        .values({ id: 1, ...settings } as typeof companySettings.$inferInsert)
        .returning();
      return created;
    }
  }

  // ── Roof purchases ──────────────────────────────────────────────────────
  async createRoofPurchase(purchase: typeof roofPurchases.$inferInsert): Promise<RoofPurchase> {
    const [p] = await db.insert(roofPurchases).values(purchase).returning();
    return p;
  }

  async getRoofPurchaseByAccessToken(accessToken: string): Promise<RoofPurchase | undefined> {
    const [p] = await db.select().from(roofPurchases).where(eq(roofPurchases.accessToken, accessToken));
    return p;
  }

  async getRoofPurchaseByStripeSession(sessionId: string): Promise<RoofPurchase | undefined> {
    const [p] = await db.select().from(roofPurchases).where(eq(roofPurchases.stripeSessionId, sessionId));
    return p;
  }

  async updateRoofPurchase(id: number, updates: Partial<typeof roofPurchases.$inferInsert>): Promise<RoofPurchase | undefined> {
    const [p] = await db.update(roofPurchases).set(updates).where(eq(roofPurchases.id, id)).returning();
    return p;
  }
}

export const storage = new DatabaseStorage();
