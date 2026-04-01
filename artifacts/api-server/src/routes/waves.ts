import { Router, type IRouter } from "express";
import { eq, and, gt, desc } from "drizzle-orm";
import { db, wavesTable, usersTable } from "@workspace/db";

const router: IRouter = Router();

router.post("/waves", async (req, res): Promise<void> => {
  const { fromUserId, toUserId, groupId } = req.body ?? {};
  if (!Number.isInteger(fromUserId) || !Number.isInteger(toUserId) || !Number.isInteger(groupId)) {
    res.status(400).json({ error: "fromUserId, toUserId, groupId must be integers" });
    return;
  }
  const [wave] = await db.insert(wavesTable).values({ fromUserId, toUserId, groupId }).returning();
  res.status(201).json(wave);
});

router.get("/waves/incoming/:userId", async (req, res): Promise<void> => {
  const userId = parseInt(req.params.userId, 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid userId" });
    return;
  }
  const since = new Date(Date.now() - 60 * 1000);
  const waves = await db
    .select({
      id: wavesTable.id,
      fromUserId: wavesTable.fromUserId,
      fromName: usersTable.name,
      createdAt: wavesTable.createdAt,
    })
    .from(wavesTable)
    .innerJoin(usersTable, eq(wavesTable.fromUserId, usersTable.id))
    .where(and(eq(wavesTable.toUserId, userId), gt(wavesTable.createdAt, since)))
    .orderBy(desc(wavesTable.createdAt));
  res.json(waves);
});

export default router;
