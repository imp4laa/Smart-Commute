import { Router } from "express";
import { db } from "@workspace/db";
import { reportsTable, carpoolListingsTable } from "@workspace/db";
import { sql, eq, count } from "drizzle-orm";

const router = Router();

router.get("/analytics/summary", async (_req, res) => {
  const [reportCounts] = await db.select({
    total: count(),
    pending: sql<number>`sum(case when status = 'pending' then 1 else 0 end)::int`,
    resolved: sql<number>`sum(case when status = 'resolved' then 1 else 0 end)::int`,
  }).from(reportsTable);

  const [carpoolCount] = await db.select({ total: count() }).from(carpoolListingsTable);

  // Get top violation category
  const categoryBreakdown = await db.select({
    category: reportsTable.category,
    cnt: count(),
  }).from(reportsTable).groupBy(reportsTable.category).orderBy(sql`count(*) desc`).limit(1);

  const topViolation = categoryBreakdown[0]?.category ?? "overspeeding";

  res.json({
    totalReports: Number(reportCounts.total),
    pendingReports: Number(reportCounts.pending ?? 0),
    resolvedReports: Number(reportCounts.resolved ?? 0),
    totalCarpoolListings: Number(carpoolCount.total),
    avgCommuteTime: 32.5,
    activeVehicles: 24,
    topViolation,
    carbonSaved: 142.8,
  });
});

router.get("/analytics/traffic-heatmap", (_req, res) => {
  // Simulated heatmap data for major Indian cities/areas
  const heatmapData = [
    // Mumbai
    { lat: 19.076, lng: 72.877, intensity: 0.9 },
    { lat: 19.059, lng: 72.834, intensity: 0.8 },
    { lat: 19.121, lng: 72.908, intensity: 0.7 },
    { lat: 18.992, lng: 72.837, intensity: 0.85 },
    { lat: 19.044, lng: 72.862, intensity: 0.6 },
    { lat: 19.013, lng: 72.853, intensity: 0.75 },
    { lat: 19.098, lng: 72.891, intensity: 0.65 },
    { lat: 19.183, lng: 72.834, intensity: 0.55 },
    { lat: 19.217, lng: 72.978, intensity: 0.45 },
    { lat: 19.302, lng: 72.852, intensity: 0.5 },
    { lat: 19.169, lng: 72.968, intensity: 0.7 },
    { lat: 18.960, lng: 72.820, intensity: 0.8 },
    { lat: 19.033, lng: 72.820, intensity: 0.9 },
    { lat: 18.938, lng: 72.834, intensity: 0.95 },
    { lat: 19.073, lng: 72.833, intensity: 0.85 },
  ];
  res.json(heatmapData);
});

router.get("/analytics/reports-by-category", async (_req, res) => {
  const breakdown = await db.select({
    category: reportsTable.category,
    count: count(),
  }).from(reportsTable).groupBy(reportsTable.category);

  const labelMap: Record<string, string> = {
    overspeeding: "Overspeeding",
    wrong_side: "Wrong Side",
    no_helmet: "No Helmet",
    no_seatbelt: "No Seatbelt",
    other: "Other",
  };

  // Ensure all categories are present
  const allCategories = ["overspeeding", "wrong_side", "no_helmet", "no_seatbelt", "other"];
  const result = allCategories.map(cat => {
    const found = breakdown.find(b => b.category === cat);
    return {
      category: cat,
      count: found ? Number(found.count) : 0,
      label: labelMap[cat] ?? cat,
    };
  });

  res.json(result);
});

router.get("/analytics/commute-trends", (_req, res) => {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const trends = days.map((day, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const isWeekend = i >= 5;
    return {
      date: d.toISOString().split("T")[0],
      avgMinutes: isWeekend ? 18 + Math.random() * 10 : 28 + Math.random() * 20,
      day,
    };
  });
  res.json(trends);
});

export default router;
