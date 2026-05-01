import { Router, type IRouter } from "express";
import { eq, and, gt, desc, ne } from "drizzle-orm";
import { db, thoughtsTable, usersTable } from "@workspace/db";

const router: IRouter = Router();

router.post("/thoughts", async (req, res): Promise<void> => {
  const { fromUserId, groupId, label } = req.body ?? {};
  if (!Number.isInteger(fromUserId) || !Number.isInteger(groupId) || typeof label !== "string" || !label.trim()) {
    res.status(400).json({ error: "fromUserId, groupId (integers) and label (string) are required" });
    return;
  }
  const [thought] = await db.insert(thoughtsTable).values({ fromUserId, groupId, label: label.trim() }).returning();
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
