import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

const router: IRouter = Router();

router.post("/push/subscribe", async (req, res): Promise<void> => {
  const { userId, subscription } = req.body ?? {};
  if (
    !Number.isInteger(userId) ||
    !subscription?.endpoint ||
    !subscription?.keys?.p256dh ||
    !subscription?.keys?.auth
  ) {
    res.status(400).json({ error: "userId and valid subscription are required" });
    return;
  }
  await db.execute(sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (${userId}, ${subscription.endpoint}, ${subscription.keys.p256dh}, ${subscription.keys.auth})
    ON CONFLICT (user_id, endpoint) DO UPDATE
      SET p256dh = ${subscription.keys.p256dh},
          auth   = ${subscription.keys.auth}
  `);
  res.json({ ok: true });
});

export default router;
