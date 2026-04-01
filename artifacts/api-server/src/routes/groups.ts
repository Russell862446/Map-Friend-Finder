import { Router, type IRouter } from "express";
import { eq, and, count, inArray } from "drizzle-orm";
import { db, groupsTable, groupMembersTable, usersTable } from "@workspace/db";
import {
  ListGroupsQueryParams,
  ListGroupsResponse,
  CreateGroupBody,
  GetGroupParams,
  GetGroupResponse,
  JoinGroupBody,
  JoinGroupResponse,
  ListGroupMembersParams,
  ListGroupMembersResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

router.get("/groups", async (req, res): Promise<void> => {
  const params = ListGroupsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const memberships = await db.select({ groupId: groupMembersTable.groupId })
    .from(groupMembersTable)
    .where(eq(groupMembersTable.userId, params.data.userId));

  const groupIds = memberships.map((m) => m.groupId);
  if (groupIds.length === 0) {
    res.json(ListGroupsResponse.parse([]));
    return;
  }

  const groups = await db.select().from(groupsTable)
    .where(inArray(groupsTable.id, groupIds));

  res.json(ListGroupsResponse.parse(groups));
});

router.post("/groups", async (req, res): Promise<void> => {
  const body = CreateGroupBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  let inviteCode = generateInviteCode();
  let attempts = 0;
  while (attempts < 5) {
    const [existing] = await db.select().from(groupsTable).where(eq(groupsTable.inviteCode, inviteCode));
    if (!existing) break;
    inviteCode = generateInviteCode();
    attempts++;
  }

  const [group] = await db.insert(groupsTable).values({
    name: body.data.name,
    inviteCode,
    createdByUserId: body.data.userId,
  }).returning();

  await db.insert(groupMembersTable).values({
    groupId: group.id,
    userId: body.data.userId,
  });

  res.status(201).json(group);
});

router.get("/groups/join", async (_req, res): Promise<void> => {
  res.status(405).json({ error: "Use POST to join a group" });
});

router.post("/groups/join", async (req, res): Promise<void> => {
  const body = JoinGroupBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [group] = await db.select().from(groupsTable)
    .where(eq(groupsTable.inviteCode, body.data.inviteCode.toUpperCase()));

  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }

  const [existing] = await db.select().from(groupMembersTable)
    .where(and(
      eq(groupMembersTable.groupId, group.id),
      eq(groupMembersTable.userId, body.data.userId)
    ));

  if (!existing) {
    await db.insert(groupMembersTable).values({
      groupId: group.id,
      userId: body.data.userId,
    });
  }

  res.json(JoinGroupResponse.parse(group));
});

router.get("/groups/:groupId", async (req, res): Promise<void> => {
  const params = GetGroupParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [group] = await db.select().from(groupsTable).where(eq(groupsTable.id, params.data.groupId));
  if (!group) {
    res.status(404).json({ error: "Group not found" });
    return;
  }

  const [memberCount] = await db.select({ count: count() }).from(groupMembersTable)
    .where(eq(groupMembersTable.groupId, group.id));

  res.json(GetGroupResponse.parse({
    ...group,
    memberCount: memberCount.count,
  }));
});

router.get("/groups/:groupId/members", async (req, res): Promise<void> => {
  const params = ListGroupMembersParams.safeParse(req.params);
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

  const result = members.map((m) => ({
    ...m,
    latitude: null,
    longitude: null,
    country: null,
    countryCode: null,
    city: null,
    updatedAt: null,
    isOnline: false,
  }));

  res.json(ListGroupMembersResponse.parse(result));
});

export default router;
