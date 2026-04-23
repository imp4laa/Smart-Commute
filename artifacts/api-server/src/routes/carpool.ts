import { Router } from "express";
import { db } from "@workspace/db";
import { carpoolListingsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { CreateCarpoolListingBody, FindCarpoolMatchesBody } from "@workspace/api-zod";

const router = Router();

router.get("/carpool", async (req, res) => {
  const listings = await db.select().from(carpoolListingsTable)
    .orderBy(desc(carpoolListingsTable.departureTime))
    .limit(50);
  res.json(listings.map(formatListing));
});

router.post("/carpool", async (req, res) => {
  const parsed = CreateCarpoolListingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { driverName, origin, destination, originCoords, destinationCoords, departureTime, seatsAvailable, pricePerSeat, gender, contact } = parsed.data;
  const [listing] = await db.insert(carpoolListingsTable).values({
    driverName,
    origin,
    destination,
    originLat: originCoords.lat,
    originLng: originCoords.lng,
    destinationLat: destinationCoords.lat,
    destinationLng: destinationCoords.lng,
    departureTime: new Date(departureTime),
    seatsAvailable,
    pricePerSeat,
    gender: gender as any,
    contact,
  }).returning();

  res.status(201).json(formatListing(listing));
});

router.post("/carpool/matches", async (req, res) => {
  const parsed = FindCarpoolMatchesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { origin, destination } = parsed.data;

  // Simple text-based matching
  const allListings = await db.select().from(carpoolListingsTable)
    .orderBy(desc(carpoolListingsTable.departureTime))
    .limit(100);

  const originLower = origin.toLowerCase();
  const destLower = destination.toLowerCase();

  const matches = allListings.filter(l => {
    const originWords = originLower.split(/\s+/);
    const destWords = destLower.split(/\s+/);
    const lOriginLower = l.origin.toLowerCase();
    const lDestLower = l.destination.toLowerCase();
    return (
      originWords.some(w => w.length > 3 && lOriginLower.includes(w)) &&
      destWords.some(w => w.length > 3 && lDestLower.includes(w))
    );
  });

  res.json(matches.slice(0, 10).map(formatListing));
});

function formatListing(l: typeof carpoolListingsTable.$inferSelect) {
  return {
    id: String(l.id),
    driverName: l.driverName,
    origin: l.origin,
    destination: l.destination,
    originCoords: { lat: l.originLat, lng: l.originLng },
    destinationCoords: { lat: l.destinationLat, lng: l.destinationLng },
    departureTime: l.departureTime,
    seatsAvailable: l.seatsAvailable,
    pricePerSeat: l.pricePerSeat,
    gender: l.gender,
    contact: l.contact,
    createdAt: l.createdAt,
  };
}

export default router;
