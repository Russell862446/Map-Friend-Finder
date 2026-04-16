import { Router } from "express";
import { db } from "@workspace/db";
import { memorialsTable, remembrancesTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

router.get("/memorials/:groupId", async (req, res) => {
  const groupId = parseInt(req.params.groupId);
  if (isNaN(groupId)) return res.status(400).json({ error: "invalid groupId" });
  const rows = await db.select().from(memorialsTable).where(eq(memorialsTable.groupId, groupId));
  res.json(rows);
});

router.post("/memorials", async (req, res) => {
  const { groupId, slotIndex, name, photoDataUrl, createdByUserId } = req.body;
  if (!groupId || slotIndex == null || !name) return res.status(400).json({ error: "missing fields" });
  const existing = await db.select().from(memorialsTable)
    .where(and(eq(memorialsTable.groupId, groupId), eq(memorialsTable.slotIndex, slotIndex)));
  if (existing.length > 0) {
    const [updated] = await db.update(memorialsTable)
      .set({ name, photoDataUrl: photoDataUrl ?? null, createdByUserId: createdByUserId ?? null })
      .where(eq(memorialsTable.id, existing[0].id))
      .returning();
    return res.json(updated);
  }
  const [created] = await db.insert(memorialsTable)
    .values({ groupId, slotIndex, name, photoDataUrl: photoDataUrl ?? null, createdByUserId: createdByUserId ?? null })
    .returning();
  res.json(created);
});

router.delete("/memorials/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "invalid id" });
  await db.delete(memorialsTable).where(eq(memorialsTable.id, id));
  res.json({ ok: true });
});

router.post("/remembrances", async (req, res) => {
  const { groupId, memorialId, fromUserId, fromName, memorialName } = req.body;
  if (!groupId || !memorialId || !fromUserId || !fromName || !memorialName)
    return res.status(400).json({ error: "missing fields" });
  const [created] = await db.insert(remembrancesTable)
    .values({ groupId, memorialId, fromUserId, fromName, memorialName })
    .returning();
  res.json(created);
});

router.get("/remembrances/group/:groupId", async (req, res) => {
  const groupId = parseInt(req.params.groupId);
  if (isNaN(groupId)) return res.status(400).json({ error: "invalid groupId" });
  const rows = await db.select().from(remembrancesTable)
    .where(eq(remembrancesTable.groupId, groupId))
    .orderBy(desc(remembrancesTable.createdAt))
    .limit(20);
  res.json(rows);
});

export default router;
