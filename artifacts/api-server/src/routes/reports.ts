import { Router } from "express";
import { db } from "@workspace/db";
import { reportsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { CreateReportBody, GetReportsQueryParams, GetReportParams } from "@workspace/api-zod";

const router = Router();

router.get("/reports", async (req, res) => {
  const parsed = GetReportsQueryParams.safeParse(req.query);
  const limit = parsed.success && parsed.data.limit ? parsed.data.limit : 50;

  let query = db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(limit);

  if (parsed.success && parsed.data.category) {
    const reports = await db.select().from(reportsTable)
      .where(eq(reportsTable.category, parsed.data.category as any))
      .orderBy(desc(reportsTable.createdAt))
      .limit(limit);
    res.json(reports.map(formatReport));
    return;
  }

  const reports = await query;
  res.json(reports.map(formatReport));
});

router.post("/reports", async (req, res) => {
  const parsed = CreateReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { category, description, location, address, imageUrl } = parsed.data;
  const [report] = await db.insert(reportsTable).values({
    category: category as any,
    description,
    lat: location.lat,
    lng: location.lng,
    address,
    imageUrl: imageUrl ?? null,
    reportedBy: "Anonymous",
  }).returning();

  res.status(201).json(formatReport(report));
});

router.get("/reports/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.id, id));
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  res.json(formatReport(report));
});

function formatReport(report: typeof reportsTable.$inferSelect) {
  return {
    id: String(report.id),
    category: report.category,
    description: report.description,
    location: { lat: report.lat, lng: report.lng },
    address: report.address,
    imageUrl: report.imageUrl ?? null,
    reportedBy: report.reportedBy,
    status: report.status,
    upvotes: report.upvotes,
    createdAt: report.createdAt,
  };
}

export default router;
