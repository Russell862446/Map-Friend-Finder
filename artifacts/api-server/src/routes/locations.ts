import { Router, type IRouter } from "express";
import { eq, and, desc, gte, lte } from "drizzle-orm";
import { db, locationsTable, locationHistoryTable, usersTable, groupMembersTable } from "@workspace/db";
import {
  UpdateLocationBody,
  UpdateLocationResponse,
  GetGroupLocationsParams,
  GetGroupLocationsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/locations", async (req, res): Promise<void> => {
  const body = UpdateLocationBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const { userId, groupId, latitude, longitude, country, countryCode, city } = body.data;

  const [existing] = await db.select().from(locationsTable)
    .where(and(
      eq(locationsTable.userId, userId),
      eq(locationsTable.groupId, groupId)
    ));

  let location;
  if (existing) {
    const [updated] = await db.update(locationsTable)
      .set({ latitude, longitude, country: country ?? null, countryCode: countryCode ?? null, city: city ?? null, updatedAt: new Date() })
      .where(and(
        eq(locationsTable.userId, userId),
        eq(locationsTable.groupId, groupId)
      ))
      .returning();
    location = updated;
  } else {
    const [inserted] = await db.insert(locationsTable).values({
      userId,
      groupId,
      latitude,
      longitude,
      country: country ?? null,
      countryCode: countryCode ?? null,
      city: city ?? null,
    }).returning();
    location = inserted;
  }

  // Always record to history
  await db.insert(locationHistoryTable).values({
    userId,
    groupId,
    latitude,
    longitude,
    country: country ?? null,
    countryCode: countryCode ?? null,
    city: city ?? null,
  });

  res.json(UpdateLocationResponse.parse(location));
});

router.get("/locations/:groupId", async (req, res): Promise<void> => {
  const params = GetGroupLocationsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const members = await db.select({
    userId: usersTable.id,
    name: usersTable.name,
    avatarColor: usersTable.avatarColor,
    avatarUrl: usersTable.avatarUrl,
  })
    .from(groupMembersTable)
    .innerJoin(usersTable, eq(groupMembersTable.userId, usersTable.id))
    .where(eq(groupMembersTable.groupId, params.data.groupId));

  const now = new Date();
  const ONLINE_THRESHOLD_MS = 15 * 60 * 1000; // 15 min (allows for 10-min interval + buffer)

  const result = await Promise.all(members.map(async (member) => {
    const [loc] = await db.select()
      .from(locationsTable)
      .where(and(
        eq(locationsTable.userId, member.userId),
        eq(locationsTable.groupId, params.data.groupId)
      ))
      .orderBy(desc(locationsTable.updatedAt))
      .limit(1);

    const isOnline = loc
      ? now.getTime() - new Date(loc.updatedAt).getTime() < ONLINE_THRESHOLD_MS
      : false;

    return {
      userId: member.userId,
      name: member.name,
      avatarColor: member.avatarColor,
      avatarUrl: member.avatarUrl ?? null,
      latitude: loc?.latitude ?? null,
      longitude: loc?.longitude ?? null,
      country: loc?.country ?? null,
      countryCode: loc?.countryCode ?? null,
      city: loc?.city ?? null,
      updatedAt: loc?.updatedAt?.toISOString() ?? null,
      isOnline,
    };
  }));

  res.json(GetGroupLocationsResponse.parse(result));
});

// Day history for a specific member: GET /api/locations/history/:groupId/:userId?date=YYYY-MM-DD
router.get("/locations/history/:groupId/:userId", async (req, res): Promise<void> => {
  const groupId = parseInt(req.params.groupId, 10);
  const userId = parseInt(req.params.userId, 10);
  if (isNaN(groupId) || isNaN(userId)) {
    res.status(400).json({ error: "Invalid groupId or userId" });
    return;
  }

  const dateStr = (req.query.date as string) || new Date().toISOString().split("T")[0];
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

  const points = await db.select({
    id: locationHistoryTable.id,
    latitude: locationHistoryTable.latitude,
    longitude: locationHistoryTable.longitude,
    city: locationHistoryTable.city,
    country: locationHistoryTable.country,
    recordedAt: locationHistoryTable.recordedAt,
  })
    .from(locationHistoryTable)
    .where(and(
      eq(locationHistoryTable.userId, userId),
      eq(locationHistoryTable.groupId, groupId),
      gte(locationHistoryTable.recordedAt, dayStart),
      lte(locationHistoryTable.recordedAt, dayEnd)
    ))
    .orderBy(locationHistoryTable.recordedAt);

  res.json(points.map(p => ({
    ...p,
    recordedAt: p.recordedAt.toISOString(),
  })));
});

export default router;
