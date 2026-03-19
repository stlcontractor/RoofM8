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

export type RoofingBreakdown = z.infer<typeof roofingBreakdownSchema>;
export type RoofGeometry = z.infer<typeof roofGeometrySchema>;
export type PipeBoot = z.infer<typeof pipeBootSchema>;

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
