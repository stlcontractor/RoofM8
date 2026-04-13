import { pgTable, text, serial, integer, timestamp, jsonb, real, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const pipeBootSchema = z.object({
  size: z.enum(['1½"', '2"', '3"', '4"']),
  quantity: z.number().int().min(0),
});

export const materialPresetNames = ["colorbond", "concrete_tile", "terracotta_tile", "asphalt_shingle"] as const;
export type MaterialPresetName = typeof materialPresetNames[number];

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
  materialPreset: z.enum(materialPresetNames).optional(),
  coverageUnits: z.number().optional(),
  coverageUnitsWithWaste: z.number().optional(),
  coverageUnitName: z.string().optional(),
  ridgeCapType: z.string().optional(),
  hipCapType: z.string().optional(),
  perFaceWaste: z.array(z.object({
    orientation: z.string(),
    areaSqFt: z.number(),
    wastePercent: z.number(),
  })).optional(),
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
  valleyCount: z.number().optional(),
  valleyLinFt: z.number().default(0),
  eavePerimeterLinFt: z.number(),
  rakeLinFt: z.number().default(0),
  wallIntersectionLinFt: z.number(),
});

export const materialPresetSchema = z.object({
  id: z.enum(materialPresetNames),
  label: z.string(),
  unitName: z.string(),
  unitNamePlural: z.string(),
  coveragePerUnitSqFt: z.number(),
  overlapFactor: z.number(),
  ridgeCapType: z.string(),
  hipCapType: z.string(),
});
export type MaterialPreset = z.infer<typeof materialPresetSchema>;

export const materialPresetsData: Record<MaterialPresetName, MaterialPreset> = {
  colorbond: {
    id: "colorbond",
    label: "Colorbond Steel",
    unitName: "sheet",
    unitNamePlural: "sheets",
    coveragePerUnitSqFt: 24,
    overlapFactor: 1.08,
    ridgeCapType: "Ridge capping (steel)",
    hipCapType: "Hip capping (steel)",
  },
  concrete_tile: {
    id: "concrete_tile",
    label: "Concrete Tile",
    unitName: "tile",
    unitNamePlural: "tiles",
    coveragePerUnitSqFt: 1.05,
    overlapFactor: 1.12,
    ridgeCapType: "Ridge cap tiles",
    hipCapType: "Hip cap tiles",
  },
  terracotta_tile: {
    id: "terracotta_tile",
    label: "Terracotta Tile",
    unitName: "tile",
    unitNamePlural: "tiles",
    coveragePerUnitSqFt: 0.95,
    overlapFactor: 1.14,
    ridgeCapType: "Ridge cap tiles (terracotta)",
    hipCapType: "Hip cap tiles (terracotta)",
  },
  asphalt_shingle: {
    id: "asphalt_shingle",
    label: "Asphalt Shingle",
    unitName: "square",
    unitNamePlural: "squares",
    coveragePerUnitSqFt: 100,
    overlapFactor: 1.0,
    ridgeCapType: "Ridge cap shingles",
    hipCapType: "Hip cap shingles",
  },
};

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
  logoUrl: text("logo_url").notNull().default(""),
  brandColor: text("brand_color").notNull().default(""),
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
  referralCode: text("referral_code"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type RoofPurchase = typeof roofPurchases.$inferSelect;
export const insertRoofPurchaseSchema = createInsertSchema(roofPurchases).omit({ id: true, createdAt: true });

// ── Report credits table (bulk purchases) ─────────────────────────────────
export const reportCredits = pgTable("report_credits", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  totalCredits: integer("total_credits").notNull(),
  usedCredits: integer("used_credits").notNull().default(0),
  packageType: text("package_type").notNull(),
  stripeSessionId: text("stripe_session_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ReportCredit = typeof reportCredits.$inferSelect;
export const insertReportCreditSchema = createInsertSchema(reportCredits).omit({ id: true, createdAt: true });
export type InsertReportCredit = z.infer<typeof insertReportCreditSchema>;

// ── Referral codes table ──────────────────────────────────────────────────
export const referralCodes = pgTable("referral_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  ownerEmail: text("owner_email").notNull(),
  usesCount: integer("uses_count").notNull().default(0),
  creditBalance: integer("credit_balance").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export type ReferralCode = typeof referralCodes.$inferSelect;
export const insertReferralCodeSchema = createInsertSchema(referralCodes).omit({ id: true, createdAt: true });
export type InsertReferralCode = z.infer<typeof insertReferralCodeSchema>;

// ── Subscriptions table ────────────────────────────────────────────────────
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  planId: text("plan_id").notNull(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeCustomerId: text("stripe_customer_id"),
  status: text("status").notNull().default("active"),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  reportsUsed: integer("reports_used").notNull().default(0),
  reportsLimit: integer("reports_limit").notNull(),
  cancelAtPeriodEnd: integer("cancel_at_period_end").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type Subscription = typeof subscriptions.$inferSelect;
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export const SUBSCRIPTION_PLANS = {
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 79,
    reportsPerMonth: 10,
    pricePerReport: 7.90,
    features: ["10 reports/month", "Satellite measurements", "PDF reports", "Email support"],
  },
  professional: {
    id: "professional",
    name: "Professional",
    priceMonthly: 149,
    reportsPerMonth: 30,
    pricePerReport: 4.97,
    features: ["30 reports/month", "Everything in Starter", "CertainTeed visualizer", "Priority support"],
  },
  business: {
    id: "business",
    name: "Business",
    priceMonthly: 299,
    reportsPerMonth: 75,
    pricePerReport: 3.99,
    features: ["75 reports/month", "Everything in Professional", "Team accounts", "API access"],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceMonthly: 499,
    reportsPerMonth: 200,
    pricePerReport: 2.50,
    features: ["200 reports/month", "Everything in Business", "Custom branding", "Dedicated support"],
  },
} as const;

export type SubscriptionPlanId = keyof typeof SUBSCRIPTION_PLANS;

// ── CertainTeed Product Lines & Colors ────────────────────────────────────
export interface CertainTeedColor {
  name: string;
  hex: string;
}

export interface CertainTeedProductLine {
  id: string;
  name: string;
  description: string;
  warranty: string;
  colors: CertainTeedColor[];
}

export const CERTAINTEED_PRODUCTS: CertainTeedProductLine[] = [
  {
    id: "landmark",
    name: "Landmark",
    description: "Best-selling architectural shingle with classic styling",
    warranty: "Lifetime limited",
    colors: [
      { name: "Weathered Wood", hex: "#8B7355" },
      { name: "Driftwood", hex: "#A69279" },
      { name: "Moire Black", hex: "#2C2C2C" },
      { name: "Georgetown Gray", hex: "#6B6B6B" },
      { name: "Charcoal Black", hex: "#383838" },
      { name: "Burnt Sienna", hex: "#8B4513" },
      { name: "Heather Blend", hex: "#7B6B5A" },
      { name: "Pewter", hex: "#8E8E8E" },
      { name: "Resawn Shake", hex: "#6B5B4F" },
      { name: "Silver Birch", hex: "#A8A29E" },
      { name: "Cobblestone Gray", hex: "#7A7570" },
      { name: "Hunter Green", hex: "#2D5A27" },
    ],
  },
  {
    id: "landmark_pro",
    name: "Landmark Pro",
    description: "Premium architectural shingle with enhanced durability and depth",
    warranty: "Lifetime limited",
    colors: [
      { name: "Weathered Wood", hex: "#8B7355" },
      { name: "Driftwood", hex: "#A69279" },
      { name: "Moire Black", hex: "#2C2C2C" },
      { name: "Georgetown Gray", hex: "#6B6B6B" },
      { name: "Pewterwood", hex: "#7A6F63" },
      { name: "Max Def Weathered Wood", hex: "#9B8365" },
      { name: "Max Def Moire Black", hex: "#333333" },
      { name: "Max Def Georgetown Gray", hex: "#757575" },
      { name: "Burnt Sienna", hex: "#8B4513" },
      { name: "Heather Blend", hex: "#7B6B5A" },
    ],
  },
  {
    id: "presidential_shake",
    name: "Presidential Shake",
    description: "Luxury shingle mimicking authentic cedar shake appearance",
    warranty: "Lifetime limited",
    colors: [
      { name: "Autumn Blend", hex: "#8B6914" },
      { name: "Charcoal Black", hex: "#383838" },
      { name: "Country Gray", hex: "#8E8682" },
      { name: "Shadow Gray", hex: "#5C5C5C" },
      { name: "Weathered Wood", hex: "#8B7355" },
      { name: "Chestnut", hex: "#6B3A2A" },
    ],
  },
  {
    id: "grand_manor",
    name: "Grand Manor",
    description: "Ultra-premium designer shingle with dramatic shadow lines",
    warranty: "Lifetime limited",
    colors: [
      { name: "Gatehouse Slate", hex: "#5A5A5A" },
      { name: "Sherwood Forest", hex: "#3B5738" },
      { name: "Weathered Wood", hex: "#8B7355" },
      { name: "Georgian Brick", hex: "#7B3F2E" },
      { name: "Tudor Brown", hex: "#5C4033" },
    ],
  },
  {
    id: "landmark_tl",
    name: "Landmark TL",
    description: "Triple-laminate shingle for maximum thickness and dimension",
    warranty: "Lifetime limited",
    colors: [
      { name: "Weathered Wood", hex: "#8B7355" },
      { name: "Moire Black", hex: "#2C2C2C" },
      { name: "Georgetown Gray", hex: "#6B6B6B" },
      { name: "Driftwood", hex: "#A69279" },
      { name: "Burnt Sienna", hex: "#8B4513" },
      { name: "Pewter", hex: "#8E8E8E" },
    ],
  },
];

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
