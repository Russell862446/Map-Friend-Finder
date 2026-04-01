import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, locationsTable, usersTable, groupMembersTable } from "@workspace/db";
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
  })
    .from(groupMembersTable)
    .innerJoin(usersTable, eq(groupMembersTable.userId, usersTable.id))
    .where(eq(groupMembersTable.groupId, params.data.groupId));

  const now = new Date();
  const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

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

export default router;
