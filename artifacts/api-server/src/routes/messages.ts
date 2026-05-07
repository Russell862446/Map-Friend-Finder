import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import webpush from "web-push";

webpush.setVapidDetails(
  process.env.VAPID_EMAIL ?? "mailto:app@familylocation.app",
  process.env.VAPID_PUBLIC_KEY ?? "",
  process.env.VAPID_PRIVATE_KEY ?? ""
);

const router: IRouter = Router();

router.post("/messages", async (req, res): Promise<void> => {
  const { fromUserId, groupId, content, toUserId, recipientLabel } = req.body ?? {};
  if (
    !Number.isInteger(fromUserId) ||
    !Number.isInteger(groupId) ||
    typeof content !== "string" ||
    !content.trim()
  ) {
    res.status(400).json({ error: "fromUserId, groupId (integers) and content (string) are required" });
    return;
  }

  const senderResult = await db.execute(sql`SELECT name FROM users WHERE id = ${fromUserId}`);
  const senderName = (senderResult.rows[0] as Record<string, unknown>)?.name as string ?? "Someone";

  await db.execute(sql`
    INSERT INTO messages (from_user_id, to_user_id, group_id, content, recipient_label)
    VALUES (
      ${fromUserId},
      ${Number.isInteger(toUserId) ? toUserId : null},
      ${groupId},
      ${content.trim()},
      ${typeof recipientLabel === "string" ? recipientLabel : null}
    )
  `);

  const notifTitle = `💬 ${senderName}`;
  const notifBody = content.trim();
  const payload = JSON.stringify({ title: notifTitle, body: notifBody, tag: "message", url: "/" });

  let subsResult;
  if (Number.isInteger(toUserId)) {
    subsResult = await db.execute(sql`
      SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ${toUserId}
    `);
  } else {
    subsResult = await db.execute(sql`
      SELECT ps.endpoint, ps.p256dh, ps.auth
      FROM push_subscriptions ps
      JOIN group_members gm ON gm.user_id = ps.user_id
      WHERE gm.group_id = ${groupId} AND ps.user_id != ${fromUserId}
    `);
  }

  await Promise.allSettled(
    (subsResult.rows as Array<{ endpoint: string; p256dh: string; auth: string }>).map((sub) =>
      webpush
        .sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload)
        .catch(() => {})
    )
  );

  res.status(201).json({ ok: true });
});

router.get("/messages/incoming/:userId", async (req, res): Promise<void> => {
  const userId = parseInt(req.params.userId, 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid userId" });
    return;
  }
  const since = new Date(Date.now() - 60 * 1000);
  const result = await db.execute(sql`
    SELECT m.id, m.content, m.created_at,
           u.name AS from_name
    FROM messages m
    JOIN users u ON u.id = m.from_user_id
    WHERE m.to_user_id = ${userId}
      AND m.created_at > ${since}
    ORDER BY m.created_at DESC
  `);
  res.json(result.rows);
});

export default router;
