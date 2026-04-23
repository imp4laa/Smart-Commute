import { Router } from "express";
import { OptimizeRouteBody } from "@workspace/api-zod";

const router = Router();

// Simulated Indian cities for geocoding
const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  "mumbai": { lat: 19.076, lng: 72.877 },
  "andheri": { lat: 19.121, lng: 72.847 },
  "bandra": { lat: 19.059, lng: 72.833 },
  "dadar": { lat: 19.019, lng: 72.843 },
  "kurla": { lat: 19.065, lng: 72.879 },
  "thane": { lat: 19.218, lng: 72.978 },
  "borivali": { lat: 19.232, lng: 72.854 },
  "vile parle": { lat: 19.099, lng: 72.849 },
  "malad": { lat: 19.187, lng: 72.849 },
  "goregaon": { lat: 19.161, lng: 72.850 },
  "sion": { lat: 19.040, lng: 72.862 },
  "chembur": { lat: 19.062, lng: 72.900 },
  "mulund": { lat: 19.172, lng: 72.956 },
  "ghatkopar": { lat: 19.077, lng: 72.908 },
  "powai": { lat: 19.117, lng: 72.906 },
  "dharavi": { lat: 19.043, lng: 72.855 },
  "worli": { lat: 19.017, lng: 72.816 },
  "lower parel": { lat: 18.997, lng: 72.829 },
  "churchgate": { lat: 18.936, lng: 72.827 },
  "cst": { lat: 18.940, lng: 72.835 },
};

function fuzzyGetCoords(input: string): { lat: number; lng: number } {
  const lower = input.toLowerCase();
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (lower.includes(city)) return coords;
  }
  // Default to Mumbai center with small offset
  return { lat: 19.076 + (Math.random() * 0.05 - 0.025), lng: 72.877 + (Math.random() * 0.05 - 0.025) };
}

function generateWaypoints(from: { lat: number; lng: number }, to: { lat: number; lng: number }, count = 4): Array<{ lat: number; lng: number }> {
  const waypoints = [from];
  for (let i = 1; i < count; i++) {
    const t = i / count;
    // Add slight curve
    const jitter = (Math.random() - 0.5) * 0.01;
    waypoints.push({
      lat: from.lat + (to.lat - from.lat) * t + jitter,
      lng: from.lng + (to.lng - from.lng) * t + jitter,
    });
  }
  waypoints.push(to);
  return waypoints;
}

router.post("/routes/optimize", (req, res) => {
  const parsed = OptimizeRouteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { origin, destination, originCoords, destinationCoords } = parsed.data;
  const fromCoords = originCoords ?? fuzzyGetCoords(origin);
  const toCoords = destinationCoords ?? fuzzyGetCoords(destination);

  const distLat = Math.abs(toCoords.lat - fromCoords.lat);
  const distLng = Math.abs(toCoords.lng - fromCoords.lng);
  const distKm = Math.sqrt(distLat * distLat + distLng * distLng) * 111;

  const fastestDuration = Math.round((distKm / 30) * 60);
  const cheapestDuration = Math.round((distKm / 20) * 60);
  const ecoDuration = Math.round((distKm / 25) * 60);

  const routes = [
    {
      id: "fastest",
      type: "fastest" as const,
      duration: fastestDuration,
      distance: Math.round(distKm * 10) / 10,
      fare: { cab: Math.round(distKm * 15 + 50), public: Math.round(distKm * 3 + 10) },
      congestion: "medium" as const,
      waypoints: generateWaypoints(fromCoords, toCoords),
      carbonFootprint: Math.round(distKm * 192),
      description: `Via NH-48 expressway — fastest route but moderate traffic near ${destination.split(",")[0]}`,
    },
    {
      id: "cheapest",
      type: "cheapest" as const,
      duration: cheapestDuration,
      distance: Math.round(distKm * 1.2 * 10) / 10,
      fare: { cab: Math.round(distKm * 11 + 30), public: Math.round(distKm * 2 + 8) },
      congestion: "high" as const,
      waypoints: generateWaypoints(fromCoords, toCoords),
      carbonFootprint: Math.round(distKm * 180),
      description: `Via Western Express Highway — economical but heavier traffic`,
    },
    {
      id: "eco_friendly",
      type: "eco_friendly" as const,
      duration: ecoDuration,
      distance: Math.round(distKm * 1.1 * 10) / 10,
      fare: { cab: Math.round(distKm * 12 + 35), public: Math.round(distKm * 2.5 + 9) },
      congestion: "low" as const,
      waypoints: generateWaypoints(fromCoords, toCoords),
      carbonFootprint: Math.round(distKm * 85),
      description: `Via local roads — least carbon emissions, light traffic`,
    },
  ];

  const weathers = ["Clear skies", "Partly cloudy", "Light rain expected", "Humid and warm"];
  res.json({
    origin,
    destination,
    routes,
    weather: weathers[Math.floor(Math.random() * weathers.length)],
    timestamp: new Date().toISOString(),
  });
});

export default router;
