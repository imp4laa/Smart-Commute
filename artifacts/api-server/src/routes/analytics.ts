import { Router } from "express";
import { db } from "@workspace/db";
import { reportsTable, carpoolListingsTable } from "@workspace/db";
import { sql, count } from "drizzle-orm";

const router = Router();

router.get("/analytics/summary", async (_req, res) => {
  const [reportCounts] = await db.select({
    total:    count(),
    pending:  sql<number>`sum(case when status = 'pending'  then 1 else 0 end)::int`,
    resolved: sql<number>`sum(case when status = 'resolved' then 1 else 0 end)::int`,
  }).from(reportsTable);

  const [carpoolCount] = await db.select({ total: count() }).from(carpoolListingsTable);

  const categoryBreakdown = await db
    .select({ category: reportsTable.category, cnt: count() })
    .from(reportsTable)
    .groupBy(reportsTable.category)
    .orderBy(sql`count(*) desc`)
    .limit(1);

  const totalReports = Number(reportCounts.total);
  const carpools     = Number(carpoolCount.total);
  const topViolation = categoryBreakdown[0]?.category ?? "overspeeding";

  // Commute time rises with incident volume (base 22 min + 2.5 per report, capped at 75)
  const avgCommuteTime = Math.min(75, Math.round(22 + totalReports * 2.5));

  // Active vehicles: base 12 + scales with carpool activity and reports
  const activeVehicles = 12 + carpools * 3 + Math.floor(totalReports / 2);

  // CO2 saved: ~71.4 kg per shared carpool trip (30 km, 4-seater petrol vs shared)
  const carbonSaved = Math.round(carpools * 71.4 * 10) / 10;

  res.json({
    totalReports,
    pendingReports:       Number(reportCounts.pending  ?? 0),
    resolvedReports:      Number(reportCounts.resolved ?? 0),
    totalCarpoolListings: carpools,
    avgCommuteTime,
    activeVehicles,
    topViolation,
    carbonSaved,
  });
});

router.get("/analytics/traffic-heatmap", (_req, res) => {
  res.json([
    // Mumbai
    { lat: 19.076, lng: 72.877, intensity: 0.90 },
    { lat: 18.938, lng: 72.835, intensity: 0.95 },
    { lat: 19.059, lng: 72.833, intensity: 0.85 },
    { lat: 19.121, lng: 72.908, intensity: 0.70 },
    // Delhi
    { lat: 28.632, lng: 77.220, intensity: 0.92 },
    { lat: 28.549, lng: 77.270, intensity: 0.80 },
    { lat: 28.679, lng: 77.069, intensity: 0.75 },
    // Bangalore
    { lat: 12.972, lng: 77.594, intensity: 0.90 },
    { lat: 12.935, lng: 77.624, intensity: 0.85 },
    { lat: 12.845, lng: 77.663, intensity: 0.80 },
    // Chennai
    { lat: 13.082, lng: 80.270, intensity: 0.88 },
    { lat: 13.000, lng: 80.270, intensity: 0.75 },
    // Kolkata
    { lat: 22.572, lng: 88.363, intensity: 0.88 },
    { lat: 22.618, lng: 88.380, intensity: 0.80 },
    // Hyderabad
    { lat: 17.385, lng: 78.487, intensity: 0.85 },
    { lat: 17.443, lng: 78.374, intensity: 0.90 },
    // Pune
    { lat: 18.520, lng: 73.856, intensity: 0.82 },
    // Ahmedabad
    { lat: 23.022, lng: 72.571, intensity: 0.78 },
    // Jaipur
    { lat: 26.912, lng: 75.787, intensity: 0.72 },
    // Kochi
    { lat: 9.939,  lng: 76.263, intensity: 0.80 },
  ]);
});

router.get("/analytics/reports-by-category", async (_req, res) => {
  const breakdown = await db
    .select({ category: reportsTable.category, count: count() })
    .from(reportsTable)
    .groupBy(reportsTable.category);

  const labelMap: Record<string, string> = {
    overspeeding: "Overspeeding",
    wrong_side:   "Wrong Side",
    no_helmet:    "No Helmet",
    no_seatbelt:  "No Seatbelt",
    other:        "Other",
  };

  const allCategories = ["overspeeding", "wrong_side", "no_helmet", "no_seatbelt", "other"];
  res.json(
    allCategories.map(cat => ({
      category: cat,
      count: Number(breakdown.find(b => b.category === cat)?.count ?? 0),
      label: labelMap[cat] ?? cat,
    }))
  );
});

router.get("/analytics/commute-trends", async (_req, res) => {
  const [{ total }] = await db.select({ total: count() }).from(reportsTable);
  const incidentFactor = Math.min(20, Number(total) * 1.5);

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  res.json(
    days.map((day, i) => {
      const isWeekend = i >= 5;
      const base = isWeekend ? 15 : 25 + incidentFactor;
      return {
        date: new Date(Date.now() - (6 - i) * 86400000).toISOString().split("T")[0],
        avgMinutes: +(base + Math.random() * 12).toFixed(1),
        day,
      };
    })
  );
});

export default router;
