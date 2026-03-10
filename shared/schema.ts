import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const measurements = pgTable("measurements", {
  id: serial("id").primaryKey(),
  jobId: text("job_id"),
  address: text("address").notNull(),
  totalSqFt: integer("total_sq_ft").notNull(),
  pitchData: jsonb("pitch_data").notNull(),
  diagramUrl: text("diagram_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  servicem8UserId: text("servicem8_user_id").unique(),
  servicem8AccessToken: text("servicem8_access_token"),
  servicem8RefreshToken: text("servicem8_refresh_token"),
  servicem8TokenExpiresAt: timestamp("servicem8_token_expires_at"),
  subscriptionStatus: text("subscription_status").default("inactive"),
  email: text("email"),
  name: text("name"),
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
