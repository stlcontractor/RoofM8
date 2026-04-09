import { pgTable, text, serial, integer, timestamp, jsonb, real, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const pipeBootSchema = z.object({
  size: z.enum(['1½"', '2"', '3"', '4"']),
  quantity: z.number().int().min(0),
});

export const roofingBreakdownSchema = z.object({
  shingleSquares: z.number(),
  wasteFactor: z.number(),
  shingleSquaresWithWaste: z.number(),
  ridgeHipLinFt: z.number(),
  dripEdgeLinFt: z.number(),
  starterLinFt: z.number(),
  starterBundles: z.number(),
  pipeBoots: z.array(pipeBootSchema),
  stepFlashingLinFt: z.number(),
});

export const roofGeometrySchema = z.object({
  segments: z.array(z.object({
    areaSqFt: z.number(),
    pitchDegrees: z.number(),
    azimuthDegrees: z.number(),
    orientation: z.string(),
  })),
  totalAreaSqFt: z.number(),
  ridgeLinFt: z.number(),
  hipLinFt: z.number(),
  eavePerimeterLinFt: z.number(),
  wallIntersectionLinFt: z.number(),
});

export type RoofingBreakdown = z.infer<typeof roofingBreakdownSchema>;
export type RoofGeometry = z.infer<typeof roofGeometrySchema>;
export type PipeBoot = z.infer<typeof pipeBootSchema>;

// ── Teams (company accounts) ──────────────────────────────────────────────
export const teams = pgTable("teams", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: integer("owner_id").notNull(),
  measurementsUsed: integer("measurements_used").default(0),
  measurementsLimit: integer("measurements_limit").default(50),
  createdAt: timestamp("created_at").defaultNow(),
});

export type Team = typeof teams.$inferSelect;
export const insertTeamSchema = createInsertSchema(teams).omit({ id: true, createdAt: true });
export type InsertTeam = z.infer<typeof insertTeamSchema>;

// ── Team invitations ──────────────────────────────────────────────────────
export const teamInvitations = pgTable("team_invitations", {
  id: serial("id").primaryKey(),
  teamId: integer("team_id").notNull(),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type TeamInvitation = typeof teamInvitations.$inferSelect;
export const insertTeamInvitationSchema = createInsertSchema(teamInvitations).omit({ id: true, createdAt: true });
export type InsertTeamInvitation = z.infer<typeof insertTeamInvitationSchema>;

// ── Measurements table ─────────────────────────────────────────────────────
export const measurements = pgTable("measurements", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  jobId: text("job_id"),
  address: text("address").notNull(),
  totalSqFt: integer("total_sq_ft").notNull(),
  pitchData: jsonb("pitch_data").notNull(),
  diagramUrl: text("diagram_url"),
  roofGeometry: jsonb("roof_geometry"),
  roofingBreakdown: jsonb("roofing_breakdown"),
  wasteFactor: real("waste_factor"),
  imageryDate: text("imagery_date"),
  shareToken: text("share_token").unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

// ── Company settings table (singleton, id=1) ───────────────────────────────
export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  abn: text("abn").notNull().default(""),
  licenseNumber: text("license_number").notNull().default(""),
  contactEmail: text("contact_email").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type CompanySettings = typeof companySettings.$inferSelect;
export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({ id: true, updatedAt: true });

// ── Users table ────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").unique().notNull(),
  password: text("password").notNull(),
  isAdmin: integer("is_admin").default(0),
  measurementsUsed: integer("measurements_used").default(0),
  measurementsLimit: integer("measurements_limit").default(10),
  teamId: integer("team_id"),
  teamRole: text("team_role"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMeasurementSchema = createInsertSchema(measurements).omit({ id: true, createdAt: true });
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });

export type Measurement = typeof measurements.$inferSelect;
export type InsertMeasurement = z.infer<typeof insertMeasurementSchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type CreateMeasurementRequest = {
  address: string;
  jobId?: string;
};

// ── Roof purchases table (public pay-per-pull) ────────────────────────────
export const roofPurchases = pgTable("roof_purchases", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  stripeSessionId: text("stripe_session_id").notNull(),
  stripePaymentStatus: text("stripe_payment_status").notNull().default("pending"),
  measurementId: integer("measurement_id"),
  accessToken: text("access_token").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export type RoofPurchase = typeof roofPurchases.$inferSelect;
export const insertRoofPurchaseSchema = createInsertSchema(roofPurchases).omit({ id: true, createdAt: true });

// ── Auth sessions table ────────────────────────────────────────────────────
export const authSessions = pgTable("auth_sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
});

// ── Addon sessions table ───────────────────────────────────────────────────
export const addonSessions = pgTable("addon_sessions", {
  token: text("token").primaryKey(),
  jobId: text("job_id").notNull(),
  address: text("address").notNull(),
  sm8AccessToken: text("sm8_access_token").notNull(),
  accountUUID: text("account_uuid").notNull(),
  measurementId: integer("measurement_id"),
  expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
});
