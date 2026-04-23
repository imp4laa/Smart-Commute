import { Router } from "express";

const router = Router();

type VehicleType = "bus" | "metro" | "auto";
type Occupancy   = "low" | "medium" | "high";

interface BaseVehicle {
  id: string; type: VehicleType; route: string;
  baseLat: number; baseLng: number; speed: number;
  occupancy: Occupancy; nextStop: string; etaMinutes: number;
  city: string;
}

const BASE_VEHICLES: BaseVehicle[] = [
  // ── Mumbai ──────────────────────────────────────────────────────
  { id:"MUM-BUS-001",   type:"bus",   route:"BEST Route 1",              baseLat:19.076, baseLng:72.877, speed:25, occupancy:"high",   nextStop:"Dadar",       etaMinutes:3,  city:"Mumbai" },
  { id:"MUM-BUS-002",   type:"bus",   route:"BEST Route 9",              baseLat:19.059, baseLng:72.834, speed:18, occupancy:"medium", nextStop:"Bandra",      etaMinutes:7,  city:"Mumbai" },
  { id:"MUM-BUS-003",   type:"bus",   route:"BEST Route 33",             baseLat:19.121, baseLng:72.908, speed:20, occupancy:"low",    nextStop:"Andheri",     etaMinutes:5,  city:"Mumbai" },
  { id:"MUM-METRO-001", type:"metro", route:"Line 1 (Versova–Ghatkopar)",baseLat:19.106, baseLng:72.866, speed:60, occupancy:"high",   nextStop:"Chakala",     etaMinutes:2,  city:"Mumbai" },
  { id:"MUM-METRO-002", type:"metro", route:"Line 2A (Dahisar–DN Nagar)",baseLat:19.243, baseLng:72.856, speed:65, occupancy:"medium", nextStop:"Poisar",      etaMinutes:4,  city:"Mumbai" },
  { id:"MUM-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:19.044, baseLng:72.862, speed:15, occupancy:"low",    nextStop:"Kurla",       etaMinutes:6,  city:"Mumbai" },
  { id:"MUM-AUTO-002",  type:"auto",  route:"Shared Auto",               baseLat:19.013, baseLng:72.853, speed:12, occupancy:"medium", nextStop:"Sion",        etaMinutes:8,  city:"Mumbai" },

  // ── Delhi ───────────────────────────────────────────────────────
  { id:"DEL-BUS-001",   type:"bus",   route:"DTC Route 615",             baseLat:28.632, baseLng:77.220, speed:22, occupancy:"high",   nextStop:"Connaught Pl",etaMinutes:4,  city:"Delhi" },
  { id:"DEL-BUS-002",   type:"bus",   route:"DTC Route 413",             baseLat:28.549, baseLng:77.270, speed:20, occupancy:"medium", nextStop:"Lajpat Nagar",etaMinutes:6,  city:"Delhi" },
  { id:"DEL-METRO-001", type:"metro", route:"Blue Line (Dwarka–Noida)",  baseLat:28.632, baseLng:77.220, speed:70, occupancy:"high",   nextStop:"Rajiv Chowk", etaMinutes:2,  city:"Delhi" },
  { id:"DEL-METRO-002", type:"metro", route:"Yellow Line (Samaypur–HUDA)",baseLat:28.679,baseLng:77.069, speed:68, occupancy:"medium", nextStop:"Chandni Chowk",etaMinutes:3, city:"Delhi" },
  { id:"DEL-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:28.620, baseLng:77.210, speed:14, occupancy:"low",    nextStop:"Karol Bagh",  etaMinutes:5,  city:"Delhi" },

  // ── Bangalore ───────────────────────────────────────────────────
  { id:"BLR-BUS-001",   type:"bus",   route:"BMTC Route 500C",           baseLat:12.972, baseLng:77.594, speed:20, occupancy:"high",   nextStop:"MG Road",     etaMinutes:4,  city:"Bangalore" },
  { id:"BLR-BUS-002",   type:"bus",   route:"BMTC Route 500B",           baseLat:12.845, baseLng:77.663, speed:18, occupancy:"medium", nextStop:"E-City Gate", etaMinutes:6,  city:"Bangalore" },
  { id:"BLR-METRO-001", type:"metro", route:"Purple Line (Mysore–Baiyappanahalli)",baseLat:12.970,baseLng:77.607,speed:65,occupancy:"high",nextStop:"MG Road",etaMinutes:2,city:"Bangalore"},
  { id:"BLR-METRO-002", type:"metro", route:"Green Line (Nagasandra–Silk Board)",baseLat:12.935,baseLng:77.624,speed:62,occupancy:"medium",nextStop:"Majestic",etaMinutes:3,city:"Bangalore"},
  { id:"BLR-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:12.960, baseLng:77.580, speed:12, occupancy:"low",    nextStop:"Koramangala", etaMinutes:7,  city:"Bangalore" },

  // ── Chennai ─────────────────────────────────────────────────────
  { id:"CHE-BUS-001",   type:"bus",   route:"MTC Route 7G",              baseLat:13.082, baseLng:80.270, speed:22, occupancy:"high",   nextStop:"T. Nagar",    etaMinutes:4,  city:"Chennai" },
  { id:"CHE-BUS-002",   type:"bus",   route:"MTC Route 21B",             baseLat:13.000, baseLng:80.270, speed:18, occupancy:"medium", nextStop:"Velachery",   etaMinutes:5,  city:"Chennai" },
  { id:"CHE-METRO-001", type:"metro", route:"Green Line (Airport–St. Thomas)",baseLat:13.060,baseLng:80.260,speed:60,occupancy:"medium",nextStop:"Alandur",etaMinutes:3,city:"Chennai"},
  { id:"CHE-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:13.070, baseLng:80.240, speed:13, occupancy:"low",    nextStop:"Tambaram",    etaMinutes:8,  city:"Chennai" },

  // ── Kolkata ─────────────────────────────────────────────────────
  { id:"KOL-BUS-001",   type:"bus",   route:"WBTC Route S-9",            baseLat:22.572, baseLng:88.363, speed:20, occupancy:"high",   nextStop:"Park Street", etaMinutes:3,  city:"Kolkata" },
  { id:"KOL-METRO-001", type:"metro", route:"Blue Line (Dakshineswar–Kavi Subhash)",baseLat:22.550,baseLng:88.350,speed:55,occupancy:"high",nextStop:"Esplanade",etaMinutes:2,city:"Kolkata"},
  { id:"KOL-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:22.618, baseLng:88.380, speed:12, occupancy:"medium", nextStop:"Salt Lake",   etaMinutes:6,  city:"Kolkata" },

  // ── Hyderabad ───────────────────────────────────────────────────
  { id:"HYD-BUS-001",   type:"bus",   route:"TSRTC Route 8",             baseLat:17.443, baseLng:78.374, speed:22, occupancy:"high",   nextStop:"HITEC City",  etaMinutes:5,  city:"Hyderabad" },
  { id:"HYD-METRO-001", type:"metro", route:"Red Line (Miyapur–LB Nagar)",baseLat:17.385,baseLng:78.487,speed:65, occupancy:"high",   nextStop:"Ameerpet",    etaMinutes:2,  city:"Hyderabad" },
  { id:"HYD-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:17.400, baseLng:78.460, speed:13, occupancy:"low",    nextStop:"Gachibowli",  etaMinutes:7,  city:"Hyderabad" },

  // ── Pune ────────────────────────────────────────────────────────
  { id:"PUN-BUS-001",   type:"bus",   route:"PMPML Route 11",            baseLat:18.520, baseLng:73.856, speed:20, occupancy:"medium", nextStop:"FC Road",     etaMinutes:4,  city:"Pune" },
  { id:"PUN-BUS-002",   type:"bus",   route:"PMPML Route 52",            baseLat:18.560, baseLng:73.780, speed:18, occupancy:"high",   nextStop:"Hinjewadi",   etaMinutes:8,  city:"Pune" },
  { id:"PUN-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:18.510, baseLng:73.850, speed:12, occupancy:"low",    nextStop:"Kothrud",     etaMinutes:6,  city:"Pune" },

  // ── Ahmedabad ───────────────────────────────────────────────────
  { id:"AMD-BUS-001",   type:"bus",   route:"AMTS Route 81",             baseLat:23.022, baseLng:72.571, speed:22, occupancy:"medium", nextStop:"CG Road",     etaMinutes:4,  city:"Ahmedabad" },
  { id:"AMD-BRT-001",   type:"metro", route:"BRT (BRTS Corridor)",       baseLat:23.040, baseLng:72.550, speed:35, occupancy:"high",   nextStop:"Naroda",      etaMinutes:3,  city:"Ahmedabad" },
  { id:"AMD-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:23.030, baseLng:72.560, speed:13, occupancy:"low",    nextStop:"Satellite",   etaMinutes:5,  city:"Ahmedabad" },

  // ── Jaipur ──────────────────────────────────────────────────────
  { id:"JAI-BUS-001",   type:"bus",   route:"RSRTC City Route 2",        baseLat:26.912, baseLng:75.787, speed:20, occupancy:"medium", nextStop:"MI Road",     etaMinutes:5,  city:"Jaipur" },
  { id:"JAI-METRO-001", type:"metro", route:"Pink Line (Mansarovar–Badi Chaupar)",baseLat:26.900,baseLng:75.800,speed:45,occupancy:"medium",nextStop:"Chandpol",etaMinutes:3,city:"Jaipur"},
  { id:"JAI-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:26.920, baseLng:75.770, speed:12, occupancy:"low",    nextStop:"Vaishali",    etaMinutes:7,  city:"Jaipur" },

  // ── Kochi ───────────────────────────────────────────────────────
  { id:"KCH-BUS-001",   type:"bus",   route:"KSRTC Route K1",            baseLat:9.939,  baseLng:76.263, speed:20, occupancy:"medium", nextStop:"MG Road",     etaMinutes:4,  city:"Kochi" },
  { id:"KCH-METRO-001", type:"metro", route:"Kochi Metro (Aluva–Petta)", baseLat:9.960,  baseLng:76.280, speed:50, occupancy:"high",   nextStop:"Ernakulam",   etaMinutes:2,  city:"Kochi" },
  { id:"KCH-AUTO-001",  type:"auto",  route:"Shared Auto",               baseLat:9.930,  baseLng:76.260, speed:12, occupancy:"low",    nextStop:"Vyttila",     etaMinutes:6,  city:"Kochi" },
];

let tick = 0;

router.get("/transit/vehicles", (req, res) => {
  tick++;
  const cityFilter = req.query.city as string | undefined;
  const filtered = cityFilter
    ? BASE_VEHICLES.filter(v => v.city === cityFilter)
    : BASE_VEHICLES;

  const vehicles = filtered.map(v => {
    const offsetLat = Math.sin(tick * 0.1 + v.baseLat) * 0.003;
    const offsetLng = Math.cos(tick * 0.1 + v.baseLng) * 0.003;
    return {
      id:          v.id,
      type:        v.type,
      route:       v.route,
      city:        v.city,
      location:    { lat: v.baseLat + offsetLat, lng: v.baseLng + offsetLng },
      speed:       +(v.speed + (Math.random() * 4 - 2)).toFixed(1),
      occupancy:   v.occupancy,
      nextStop:    v.nextStop,
      etaMinutes:  Math.max(1, v.etaMinutes + Math.floor(Math.random() * 3 - 1)),
    };
  });
  res.json(vehicles);
});

export default router;
