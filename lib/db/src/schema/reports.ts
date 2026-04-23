import { pgTable, text, serial, integer, timestamp, real, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reportCategoryEnum = pgEnum("report_category", [
  "overspeeding",
  "wrong_side",
  "no_helmet",
  "no_seatbelt",
  "other",
]);

export const reportStatusEnum = pgEnum("report_status", [
  "pending",
  "verified",
  "resolved",
]);

export const reportsTable = pgTable("reports", {
  id: serial("id").primaryKey(),
  category: reportCategoryEnum("category").notNull(),
  description: text("description").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  address: text("address").notNull(),
  imageUrl: text("image_url"),
  reportedBy: text("reported_by").notNull().default("Anonymous"),
  status: reportStatusEnum("status").notNull().default("pending"),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertReportSchema = createInsertSchema(reportsTable).omit({ id: true, createdAt: true, upvotes: true, status: true });
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;
