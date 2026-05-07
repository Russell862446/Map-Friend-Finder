import { Router, type IRouter } from "express";
import { eq, and, gt, desc, ne, sql } from "drizzle-orm";
import { db, thoughtsTable, usersTable } from "@workspace/db";
import webpush from "web-push";

webpush.setVapidDetails(
  process.env.VAPID_EMAIL ?? "mailto:app@familylocation.app",
  process.env.VAPID_PUBLIC_KEY ?? "",
  process.env.VAPID_PRIVATE_KEY ?? ""
);

const router: IRouter = Router();

router.post("/thoughts", async (req, res): Promise<void> => {
  const { fromUserId, groupId, label } = req.body ?? {};
  if (!Number.isInteger(fromUserId) || !Number.isInteger(groupId) || typeof label !== "string" || !label.trim()) {
    res.status(400).json({ error: "fromUserId, groupId (integers) and label (string) are required" });
    return;
  }

  const [thought] = await db.insert(thoughtsTable).values({ fromUserId, groupId, label: label.trim() }).returning();

  // Look up the sender's name
  const [sender] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, fromUserId));
  const senderName = sender?.name ?? "Someone";

  // Get push subscriptions for all group members except the sender
  const subsResult = await db.execute(sql`
    SELECT ps.endpoint, ps.p256dh, ps.auth
    FROM push_subscriptions ps
    JOIN group_members gm ON gm.user_id = ps.user_id
    WHERE gm.group_id = ${groupId}
      AND ps.user_id != ${fromUserId}
  `);

  const payload = JSON.stringify({
    title: `❤️ ${senderName} is thinking of you`,
    body: `${senderName} pressed the "${label.trim()}" cloud — they're sending love your way!`,
    tag: "thought",
    url: "/",
  });

  const sendPromises = (subsResult.rows as Array<{ endpoint: string; p256dh: string; auth: string }>).map((sub) =>
    webpush
      .sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload)
      .catch(() => {
        // subscription expired or invalid — ignore silently
      })
  );
  await Promise.allSettled(sendPromises);

  res.status(201).json(thought);
});

router.get("/thoughts/group/:groupId", async (req, res): Promise<void> => {
  const groupId = parseInt(req.params.groupId, 10);
  const excludeUserId = parseInt(req.query.excludeUserId as string, 10);
  if (isNaN(groupId)) {
    res.status(400).json({ error: "Invalid groupId" });
    return;
  }
  const since = new Date(Date.now() - 60 * 1000);
  const conditions = [
    eq(thoughtsTable.groupId, groupId),
    gt(thoughtsTable.createdAt, since),
  ];
  if (!isNaN(excludeUserId)) {
    conditions.push(ne(thoughtsTable.fromUserId, excludeUserId));
  }
  const thoughts = await db
    .select({
      id: thoughtsTable.id,
      fromUserId: thoughtsTable.fromUserId,
      fromName: usersTable.name,
      label: thoughtsTable.label,
      createdAt: thoughtsTable.createdAt,
    })
    .from(thoughtsTable)
    .innerJoin(usersTable, eq(thoughtsTable.fromUserId, usersTable.id))
    .where(and(...conditions))
    .orderBy(desc(thoughtsTable.createdAt));
  res.json(thoughts);
});

export default router;
