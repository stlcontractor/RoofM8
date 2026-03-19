import { pgTable, text, serial, integer, timestamp, jsonb, real } from "drizzle-orm/pg-core";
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

export const costLineSchema = z.object({
  material: z.string(),
  qty: z.number(),
  unit: z.string(),
  unitPrice: z.number(),
  total: z.number(),
});

export const costEstimateSchema = z.object({
  tier: z.enum(["good", "better", "best"]),
  subtotal: z.number(),
  lines: z.array(costLineSchema),
});

export type RoofingBreakdown = z.infer<typeof roofingBreakdownSchema>;
export type RoofGeometry = z.infer<typeof roofGeometrySchema>;
export type PipeBoot = z.infer<typeof pipeBootSchema>;
export type CostLine = z.infer<typeof costLineSchema>;
export type CostEstimate = z.infer<typeof costEstimateSchema>;

// ── Tiers ──────────────────────────────────────────────────────────────────
export type PricingTier = "good" | "better" | "best";

export const TIER_LABELS: Record<PricingTier, string> = {
  good: "Good",
  better: "Better",
  best: "Best",
};

export const TIER_DESCRIPTIONS: Record<PricingTier, string> = {
  good: "3-tab shingles, felt underlayment",
  better: "Architectural shingles, synthetic underlayment",
  best: "Premium/designer shingles, full I&W shield",
};

// ── Material prices table ──────────────────────────────────────────────────
export const MATERIAL_KEYS = [
  "shingles",
  "underlayment",
  "ice_water_shield",
  "ridge_cap",
  "drip_edge",
  "starter_strips",
  "step_flashing",
  "pipe_boot",
] as const;
export type MaterialKey = (typeof MATERIAL_KEYS)[number];

export const MATERIAL_LABELS: Record<MaterialKey, string> = {
  shingles: "Shingles",
  underlayment: "Underlayment",
  ice_water_shield: "Ice & Water Shield",
  ridge_cap: "Ridge / Hip Cap",
  drip_edge: "Drip Edge",
  starter_strips: "Starter Strips",
  step_flashing: "Step Flashing",
  pipe_boot: "Pipe Boots",
};

export const MATERIAL_UNITS: Record<MaterialKey, string> = {
  shingles: "per square",
  underlayment: "per square",
  ice_water_shield: "per square",
  ridge_cap: "per lin ft",
  drip_edge: "per lin ft",
  starter_strips: "per lin ft",
  step_flashing: "per lin ft",
  pipe_boot: "per unit",
};

export const materialPrices = pgTable("material_prices", {
  id: serial("id").primaryKey(),
  tier: text("tier").notNull(),
  material: text("material").notNull(),
  pricePerUnit: real("price_per_unit").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMaterialPriceSchema = createInsertSchema(materialPrices).omit({ id: true, updatedAt: true });
export type MaterialPrice = typeof materialPrices.$inferSelect;
export type InsertMaterialPrice = z.infer<typeof insertMaterialPriceSchema>;

// ── Measurements table ─────────────────────────────────────────────────────
export const measurements = pgTable("measurements", {
  id: serial("id").primaryKey(),
  jobId: text("job_id"),
  address: text("address").notNull(),
  totalSqFt: integer("total_sq_ft").notNull(),
  pitchData: jsonb("pitch_data").notNull(),
  diagramUrl: text("diagram_url"),
  roofGeometry: jsonb("roof_geometry"),
  roofingBreakdown: jsonb("roofing_breakdown"),
  wasteFactor: real("waste_factor"),
  pricingTier: text("pricing_tier"),
  costEstimates: jsonb("cost_estimates"),
  createdAt: timestamp("created_at").defaultNow(),
});

// ── Users table ────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").unique().notNull(),
  password: text("password").notNull(),
  isAdmin: integer("is_admin").default(0),
  measurementsUsed: integer("measurements_used").default(0),
  measurementsLimit: integer("measurements_limit").default(10),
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

// ── Baseline prices (2025 AU averages, used to seed empty DB) ─────────────
export const BASELINE_PRICES: Record<PricingTier, Record<MaterialKey, number>> = {
  good: {
    shingles: 90,
    underlayment: 18,
    ice_water_shield: 50,
    ridge_cap: 3.0,
    drip_edge: 1.75,
    starter_strips: 2.0,
    step_flashing: 1.5,
    pipe_boot: 15,
  },
  better: {
    shingles: 125,
    underlayment: 30,
    ice_water_shield: 62,
    ridge_cap: 4.5,
    drip_edge: 2.25,
    starter_strips: 2.5,
    step_flashing: 2.0,
    pipe_boot: 20,
  },
  best: {
    shingles: 175,
    underlayment: 45,
    ice_water_shield: 75,
    ridge_cap: 6.0,
    drip_edge: 3.0,
    starter_strips: 3.5,
    step_flashing: 2.75,
    pipe_boot: 30,
  },
};
