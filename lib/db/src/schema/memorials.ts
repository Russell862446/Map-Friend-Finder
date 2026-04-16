import { pgTable, serial, timestamp, integer, varchar, text } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { groupsTable } from "./groups";

export const memorialsTable = pgTable("memorials", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull().references(() => groupsTable.id),
  slotIndex: integer("slot_index").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  photoDataUrl: text("photo_data_url"),
  createdByUserId: integer("created_by_user_id").references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const remembrancesTable = pgTable("remembrances", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull().references(() => groupsTable.id),
  memorialId: integer("memorial_id").notNull().references(() => memorialsTable.id),
  fromUserId: integer("from_user_id").notNull().references(() => usersTable.id),
  fromName: varchar("from_name", { length: 100 }).notNull(),
  memorialName: varchar("memorial_name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Memorial = typeof memorialsTable.$inferSelect;
export type Remembrance = typeof remembrancesTable.$inferSelect;
