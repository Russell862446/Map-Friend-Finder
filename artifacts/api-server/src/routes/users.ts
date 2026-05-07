import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import {
  GetMeQueryParams,
  GetMeResponse,
  UpdateUserParams,
  UpdateUserBody,
  UpdateUserResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const AVATAR_COLORS = [
  "#4F46E5", "#7C3AED", "#DB2777", "#DC2626", "#D97706",
  "#65A30D", "#059669", "#0891B2", "#0EA5E9", "#6366F1",
];

router.get("/users/me", async (req, res): Promise<void> => {
  const params = GetMeQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { deviceId, name } = params.data;

  let [user] = await db.select().from(usersTable).where(eq(usersTable.deviceId, deviceId));

  if (!user) {
    const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const [newUser] = await db.insert(usersTable).values({
      deviceId,
      name: name ?? "Friend",
      avatarColor: randomColor,
    }).returning();
    user = newUser;
  }

  res.json(GetMeResponse.parse(user));
});

router.patch("/users/:userId", async (req, res): Promise<void> => {
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateUserBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updates: Partial<{ name: string; avatarColor: string; avatarUrl: string | null }> = {};
  if (body.data.name != null) updates.name = body.data.name;
  if (body.data.avatarColor != null) updates.avatarColor = body.data.avatarColor;
  if (Object.prototype.hasOwnProperty.call(body.data, "avatarUrl")) updates.avatarUrl = body.data.avatarUrl ?? null;

  const [user] = await db.update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, params.data.userId))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(UpdateUserResponse.parse(user));
});

export default router;
