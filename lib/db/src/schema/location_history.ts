import { pgTable, serial, timestamp, integer, doublePrecision, text } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { groupsTable } from "./groups";

export const locationHistoryTable = pgTable("location_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  groupId: integer("group_id").notNull().references(() => groupsTable.id),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  country: text("country"),
  countryCode: text("country_code"),
  city: text("city"),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
});

export type LocationHistory = typeof locationHistoryTable.$inferSelect;
