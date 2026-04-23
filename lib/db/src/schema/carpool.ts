import { pgTable, text, serial, integer, timestamp, real, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const carpoolGenderEnum = pgEnum("carpool_gender", ["any", "female_only"]);

export const carpoolListingsTable = pgTable("carpool_listings", {
  id: serial("id").primaryKey(),
  driverName: text("driver_name").notNull(),
  origin: text("origin").notNull(),
  destination: text("destination").notNull(),
  originLat: real("origin_lat").notNull(),
  originLng: real("origin_lng").notNull(),
  destinationLat: real("destination_lat").notNull(),
  destinationLng: real("destination_lng").notNull(),
  departureTime: timestamp("departure_time").notNull(),
  seatsAvailable: integer("seats_available").notNull(),
  pricePerSeat: real("price_per_seat").notNull(),
  gender: carpoolGenderEnum("gender").notNull().default("any"),
  contact: text("contact").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCarpoolSchema = createInsertSchema(carpoolListingsTable).omit({ id: true, createdAt: true });
export type InsertCarpool = z.infer<typeof insertCarpoolSchema>;
export type CarpoolListing = typeof carpoolListingsTable.$inferSelect;
