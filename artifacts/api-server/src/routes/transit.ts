import { Router } from "express";

const router = Router();

// Simulated transit vehicles around Mumbai
const BASE_VEHICLES = [
  { id: "BUS-001", type: "bus" as const, route: "BEST Route 1", baseLat: 19.076, baseLng: 72.877, speed: 25, occupancy: "high" as const, nextStop: "Dadar", etaMinutes: 3 },
  { id: "BUS-002", type: "bus" as const, route: "BEST Route 9", baseLat: 19.059, baseLng: 72.834, speed: 18, occupancy: "medium" as const, nextStop: "Bandra", etaMinutes: 7 },
  { id: "BUS-003", type: "bus" as const, route: "BEST Route 33", baseLat: 19.121, baseLng: 72.908, speed: 20, occupancy: "low" as const, nextStop: "Andheri", etaMinutes: 5 },
  { id: "METRO-001", type: "metro" as const, route: "Line 1 (Versova-Ghatkopar)", baseLat: 19.106, baseLng: 72.866, speed: 60, occupancy: "high" as const, nextStop: "Chakala", etaMinutes: 2 },
  { id: "METRO-002", type: "metro" as const, route: "Line 2A (Dahisar-DN Nagar)", baseLat: 19.243, baseLng: 72.856, speed: 65, occupancy: "medium" as const, nextStop: "Poisar", etaMinutes: 4 },
  { id: "AUTO-001", type: "auto" as const, route: "Shared Auto", baseLat: 19.044, baseLng: 72.862, speed: 15, occupancy: "low" as const, nextStop: "Kurla", etaMinutes: 6 },
  { id: "AUTO-002", type: "auto" as const, route: "Shared Auto", baseLat: 19.013, baseLng: 72.853, speed: 12, occupancy: "medium" as const, nextStop: "Sion", etaMinutes: 8 },
];

let tick = 0;

router.get("/transit/vehicles", (_req, res) => {
  tick++;
  // Simulate vehicle movement by slightly offsetting positions each call
  const vehicles = BASE_VEHICLES.map(v => {
    const offsetLat = (Math.sin(tick * 0.1 + v.baseLat) * 0.003);
    const offsetLng = (Math.cos(tick * 0.1 + v.baseLng) * 0.003);
    return {
      id: v.id,
      type: v.type,
      route: v.route,
      location: {
        lat: v.baseLat + offsetLat,
        lng: v.baseLng + offsetLng,
      },
      speed: v.speed + (Math.random() * 5 - 2.5),
      occupancy: v.occupancy,
      nextStop: v.nextStop,
      etaMinutes: Math.max(1, v.etaMinutes + Math.floor(Math.random() * 3 - 1)),
    };
  });
  res.json(vehicles);
});

export default router;
