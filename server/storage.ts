import { db } from "./db";
import {
  measurements,
  users,
  companySettings,
  roofPurchases,
  reportCredits,
  referralCodes,
  teams,
  teamInvitations,
  subscriptions,
  type Measurement,
  type User,
  type RoofingBreakdown,
  type CompanySettings,
  type RoofPurchase,
  type ReportCredit,
  type ReferralCode,
  type Team,
  type TeamInvitation,
  type Subscription,
} from "@shared/schema";
import { eq, and, inArray, sql, desc } from "drizzle-orm";
import crypto from "crypto";

export interface IStorage {
  getMeasurements(): Promise<Measurement[]>;
  getMeasurement(id: number): Promise<Measurement | undefined>;
  getMeasurementByJobId(jobId: string): Promise<Measurement | undefined>;
  getMeasurementsByUserId(userId: number): Promise<Measurement[]>;
  getMeasurementsByTeam(teamId: number): Promise<Measurement[]>;
  getMeasurementByShareToken(shareToken: string): Promise<Measurement | undefined>;
  createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement>;
  updateMeasurement(id: number, updates: Partial<typeof measurements.$inferInsert>): Promise<Measurement | undefined>;
  updateMeasurementPipeBoots(id: number, pipeBoots: RoofingBreakdown["pipeBoots"]): Promise<Measurement | undefined>;

  getUserByEmail(email: string): Promise<User | undefined>;
  getUserById(id: number): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: typeof users.$inferInsert): Promise<User>;
  updateUser(id: number, updates: Partial<typeof users.$inferInsert>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;
  incrementMeasurementCount(userId: number): Promise<User>;
  getTeamMembers(teamId: number): Promise<User[]>;

  getCompanySettings(): Promise<CompanySettings | undefined>;
  upsertCompanySettings(settings: Partial<typeof companySettings.$inferInsert>): Promise<CompanySettings>;

  createRoofPurchase(purchase: typeof roofPurchases.$inferInsert): Promise<RoofPurchase>;
  getRoofPurchaseByAccessToken(accessToken: string): Promise<RoofPurchase | undefined>;
  getRoofPurchaseByStripeSession(sessionId: string): Promise<RoofPurchase | undefined>;
  updateRoofPurchase(id: number, updates: Partial<typeof roofPurchases.$inferInsert>): Promise<RoofPurchase | undefined>;

  createTeam(team: typeof teams.$inferInsert): Promise<Team>;
  getTeam(id: number): Promise<Team | undefined>;
  updateTeam(id: number, updates: Partial<typeof teams.$inferInsert>): Promise<Team | undefined>;
  incrementTeamMeasurementCount(teamId: number): Promise<Team>;

  createTeamInvitation(invitation: typeof teamInvitations.$inferInsert): Promise<TeamInvitation>;
  getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined>;
  getTeamInvitationsByTeam(teamId: number): Promise<TeamInvitation[]>;
  getPendingInvitationByEmail(email: string, teamId: number): Promise<TeamInvitation | undefined>;
  updateTeamInvitation(id: number, updates: Partial<typeof teamInvitations.$inferInsert>): Promise<TeamInvitation | undefined>;

  createReportCredit(credit: typeof reportCredits.$inferInsert): Promise<ReportCredit>;
  getReportCreditsByEmail(email: string): Promise<ReportCredit[]>;
  getAvailableCredits(email: string): Promise<number>;
  useCredit(email: string): Promise<ReportCredit | undefined>;
  restoreCredit(creditId: number): Promise<ReportCredit | undefined>;

  createReferralCode(data: typeof referralCodes.$inferInsert): Promise<ReferralCode>;
  getReferralCodeByCode(code: string): Promise<ReferralCode | undefined>;
  getReferralCodeByEmail(email: string): Promise<ReferralCode | undefined>;
  incrementReferralUses(code: string, creditAmount: number): Promise<ReferralCode | undefined>;

  getSubscriptionByUserId(userId: number): Promise<Subscription | undefined>;
  getSubscriptionByStripeId(stripeSubId: string): Promise<Subscription | undefined>;
  createSubscription(sub: typeof subscriptions.$inferInsert): Promise<Subscription>;
  updateSubscription(id: number, updates: Partial<typeof subscriptions.$inferInsert>): Promise<Subscription | undefined>;
  incrementSubscriptionReports(userId: number): Promise<Subscription | undefined>;
  resetSubscriptionReports(subId: number): Promise<Subscription | undefined>;
}

export class DatabaseStorage implements IStorage {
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

  async getMeasurementsByUserId(userId: number): Promise<Measurement[]> {
    return await db.select().from(measurements).where(eq(measurements.userId, userId)).orderBy(measurements.id);
  }

  async getMeasurementsByTeam(teamId: number): Promise<Measurement[]> {
    const members = await this.getTeamMembers(teamId);
    if (members.length === 0) return [];
    const memberIds = members.map(m => m.id);
    return await db.select().from(measurements).where(inArray(measurements.userId, memberIds)).orderBy(measurements.id);
  }

  async getMeasurementByShareToken(shareToken: string): Promise<Measurement | undefined> {
    const [m] = await db.select().from(measurements).where(eq(measurements.shareToken, shareToken));
    return m;
  }

  async createMeasurement(measurement: typeof measurements.$inferInsert): Promise<Measurement> {
    const shareToken = crypto.randomBytes(16).toString("hex");
    const [m] = await db.insert(measurements).values({ ...measurement, shareToken }).returning();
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

  async getTeamMembers(teamId: number): Promise<User[]> {
    return await db.select().from(users).where(eq(users.teamId, teamId)).orderBy(users.id);
  }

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

  async createTeam(team: typeof teams.$inferInsert): Promise<Team> {
    const [t] = await db.insert(teams).values(team).returning();
    return t;
  }

  async getTeam(id: number): Promise<Team | undefined> {
    const [t] = await db.select().from(teams).where(eq(teams.id, id));
    return t;
  }

  async updateTeam(id: number, updates: Partial<typeof teams.$inferInsert>): Promise<Team | undefined> {
    const [t] = await db.update(teams).set(updates).where(eq(teams.id, id)).returning();
    return t;
  }

  async incrementTeamMeasurementCount(teamId: number): Promise<Team> {
    const team = await this.getTeam(teamId);
    if (!team) throw new Error("Team not found");
    const [t] = await db
      .update(teams)
      .set({ measurementsUsed: (team.measurementsUsed ?? 0) + 1 })
      .where(eq(teams.id, teamId))
      .returning();
    return t;
  }

  async createTeamInvitation(invitation: typeof teamInvitations.$inferInsert): Promise<TeamInvitation> {
    const [inv] = await db.insert(teamInvitations).values(invitation).returning();
    return inv;
  }

  async getTeamInvitationByToken(token: string): Promise<TeamInvitation | undefined> {
    const [inv] = await db.select().from(teamInvitations).where(eq(teamInvitations.token, token));
    return inv;
  }

  async getTeamInvitationsByTeam(teamId: number): Promise<TeamInvitation[]> {
    return await db.select().from(teamInvitations).where(eq(teamInvitations.teamId, teamId)).orderBy(teamInvitations.id);
  }

  async getPendingInvitationByEmail(email: string, teamId: number): Promise<TeamInvitation | undefined> {
    const [inv] = await db.select().from(teamInvitations)
      .where(and(eq(teamInvitations.email, email), eq(teamInvitations.teamId, teamId), eq(teamInvitations.status, "pending")));
    return inv;
  }

  async updateTeamInvitation(id: number, updates: Partial<typeof teamInvitations.$inferInsert>): Promise<TeamInvitation | undefined> {
    const [inv] = await db.update(teamInvitations).set(updates).where(eq(teamInvitations.id, id)).returning();
    return inv;
  }

  async createReportCredit(credit: typeof reportCredits.$inferInsert): Promise<ReportCredit> {
    const [c] = await db.insert(reportCredits).values(credit).returning();
    return c;
  }

  async getReportCreditsByEmail(email: string): Promise<ReportCredit[]> {
    return await db.select().from(reportCredits).where(eq(reportCredits.email, email)).orderBy(reportCredits.id);
  }

  async getAvailableCredits(email: string): Promise<number> {
    const credits = await this.getReportCreditsByEmail(email);
    return credits.reduce((sum, c) => sum + (c.totalCredits - c.usedCredits), 0);
  }

  async useCredit(email: string): Promise<ReportCredit | undefined> {
    const credits = await this.getReportCreditsByEmail(email);
    const available = credits.find(c => c.usedCredits < c.totalCredits);
    if (!available) return undefined;
    const [updated] = await db
      .update(reportCredits)
      .set({ usedCredits: available.usedCredits + 1 })
      .where(eq(reportCredits.id, available.id))
      .returning();
    return updated;
  }

  async restoreCredit(creditId: number): Promise<ReportCredit | undefined> {
    const [credit] = await db.select().from(reportCredits).where(eq(reportCredits.id, creditId));
    if (!credit || credit.usedCredits <= 0) return undefined;
    const [updated] = await db
      .update(reportCredits)
      .set({ usedCredits: credit.usedCredits - 1 })
      .where(eq(reportCredits.id, creditId))
      .returning();
    return updated;
  }

  async createReferralCode(data: typeof referralCodes.$inferInsert): Promise<ReferralCode> {
    const [rc] = await db.insert(referralCodes).values(data).returning();
    return rc;
  }

  async getReferralCodeByCode(code: string): Promise<ReferralCode | undefined> {
    const [rc] = await db.select().from(referralCodes).where(eq(referralCodes.code, code.toUpperCase()));
    return rc;
  }

  async getReferralCodeByEmail(email: string): Promise<ReferralCode | undefined> {
    const [rc] = await db.select().from(referralCodes).where(eq(referralCodes.ownerEmail, email.toLowerCase()));
    return rc;
  }

  async incrementReferralUses(code: string, creditAmount: number): Promise<ReferralCode | undefined> {
    const [rc] = await db.execute(
      sql`UPDATE referral_codes SET uses_count = uses_count + 1, credit_balance = credit_balance + ${creditAmount} WHERE code = ${code.toUpperCase()} RETURNING *`
    ) as any;
    if (!rc) return undefined;
    const rows = Array.isArray(rc) ? rc : (rc as any).rows ?? [rc];
    return rows[0] as ReferralCode | undefined;
  }

  async getSubscriptionByUserId(userId: number): Promise<Subscription | undefined> {
    const [s] = await db.select().from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")))
      .orderBy(desc(subscriptions.createdAt));
    return s;
  }

  async getSubscriptionByStripeId(stripeSubId: string): Promise<Subscription | undefined> {
    const [s] = await db.select().from(subscriptions)
      .where(eq(subscriptions.stripeSubscriptionId, stripeSubId));
    return s;
  }

  async createSubscription(sub: typeof subscriptions.$inferInsert): Promise<Subscription> {
    const [s] = await db.insert(subscriptions).values(sub).returning();
    return s;
  }

  async updateSubscription(id: number, updates: Partial<typeof subscriptions.$inferInsert>): Promise<Subscription | undefined> {
    const [s] = await db.update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subscriptions.id, id))
      .returning();
    return s;
  }

  async incrementSubscriptionReports(userId: number): Promise<Subscription | undefined> {
    const sub = await this.getSubscriptionByUserId(userId);
    if (!sub) return undefined;
    const [s] = await db.update(subscriptions)
      .set({ reportsUsed: sub.reportsUsed + 1, updatedAt: new Date() })
      .where(eq(subscriptions.id, sub.id))
      .returning();
    return s;
  }

  async resetSubscriptionReports(subId: number): Promise<Subscription | undefined> {
    const [s] = await db.update(subscriptions)
      .set({ reportsUsed: 0, updatedAt: new Date() })
      .where(eq(subscriptions.id, subId))
      .returning();
    return s;
  }
}

export const storage = new DatabaseStorage();
