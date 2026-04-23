import { Router } from "express";
import { OptimizeRouteBody } from "@workspace/api-zod";

const router = Router();

// ────────────────────────────────────────────────────────────────
// Nominatim geocoding (free, no key)
// ────────────────────────────────────────────────────────────────
interface Coords { lat: number; lng: number; city?: string; country?: string }

async function geocode(address: string): Promise<Coords | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&addressdetails=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "SmartCommute/1.0 (urban routing app)", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{
      lat: string; lon: string;
      address?: { city?: string; town?: string; county?: string; country?: string; state?: string };
    }>;
    if (!data.length) return null;
    const d = data[0];
    const addr = d.address ?? {};
    return {
      lat: parseFloat(d.lat),
      lng: parseFloat(d.lon),
      city: addr.city ?? addr.town ?? addr.county ?? addr.state ?? "",
      country: addr.country ?? "",
    };
  } catch { return null; }
}

// ────────────────────────────────────────────────────────────────
// OSRM road-snapped geometry (free, uses OSM road network)
// ────────────────────────────────────────────────────────────────
type OsrmProfile = "driving" | "walking" | "cycling";

async function getRoadGeometry(
  from: Coords,
  to: Coords,
  profile: OsrmProfile = "driving",
): Promise<Array<{ lat: number; lng: number }>> {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/${profile}/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}` +
      `?overview=full&geometries=geojson`;
    const res = await fetch(url, {
      headers: { "User-Agent": "SmartCommute/1.0" },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return fallback(from, to);
    const data = (await res.json()) as {
      code: string;
      routes?: Array<{ geometry: { coordinates: [number, number][] } }>;
    };
    if (data.code !== "Ok" || !data.routes?.length) return fallback(from, to);
    const coords = data.routes[0].geometry.coordinates;
    // Downsample to ≤ 100 points so the payload stays light
    return downsample(coords.map(([lng, lat]) => ({ lat, lng })), 100);
  } catch {
    return fallback(from, to);
  }
}

function downsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max) return arr;
  const step = Math.ceil(arr.length / max);
  return arr.filter((_, i) => i % step === 0 || i === arr.length - 1);
}

/** Smooth great-circle arc for long haul / flight segments */
function greatCircleArc(from: Coords, to: Coords, steps = 60): Array<{ lat: number; lng: number }> {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const φ1 = toRad(from.lat), λ1 = toRad(from.lng);
  const φ2 = toRad(to.lat),   λ2 = toRad(to.lng);
  const pts: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const A = Math.sin((1 - t) * Math.acos(Math.sin(φ1) * Math.sin(φ2) + Math.cos(φ1) * Math.cos(φ2) * Math.cos(λ2 - λ1)));
    const B = Math.sin(t       * Math.acos(Math.sin(φ1) * Math.sin(φ2) + Math.cos(φ1) * Math.cos(φ2) * Math.cos(λ2 - λ1)));
    const denom = Math.sin(Math.acos(Math.sin(φ1) * Math.sin(φ2) + Math.cos(φ1) * Math.cos(φ2) * Math.cos(λ2 - λ1)));
    if (denom < 1e-10) { pts.push({ lat: from.lat, lng: from.lng }); continue; }
    const x = (A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2)) / denom;
    const y = (A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2)) / denom;
    const z = (A * Math.sin(φ1) + B * Math.sin(φ2)) / denom;
    pts.push({ lat: toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), lng: toDeg(Math.atan2(y, x)) });
  }
  return pts;
}

function fallback(from: Coords, to: Coords): Array<{ lat: number; lng: number }> {
  const pts: Array<{ lat: number; lng: number }> = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const j = Math.sin(t * Math.PI) * 0.008 * (Math.random() > 0.5 ? 1 : -1);
    pts.push({ lat: from.lat + (to.lat - from.lat) * t + j, lng: from.lng + (to.lng - from.lng) * t + j });
  }
  return pts;
}

// ────────────────────────────────────────────────────────────────
// Haversine distance
// ────────────────────────────────────────────────────────────────
function haversineKm(a: Coords, b: Coords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
    Math.cos((b.lat * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// ────────────────────────────────────────────────────────────────
// Per-city transit profiles
// ────────────────────────────────────────────────────────────────
interface TransitProfile {
  metro: string; bus: string; localTrain: string; expressName: string;
  currency: string; fareScale: number;
}

const CITY_PROFILES: Record<string, TransitProfile> = {
  mumbai:       { metro: "Mumbai Metro",             bus: "BEST Bus",             localTrain: "Mumbai Local (Western Line)", expressName: "Rajdhani Express",        currency: "₹", fareScale: 1 },
  delhi:        { metro: "Delhi Metro",               bus: "DTC Bus",              localTrain: "Delhi EMU",                  expressName: "Shatabdi Express",        currency: "₹", fareScale: 1 },
  bangalore:    { metro: "Namma Metro",               bus: "BMTC",                 localTrain: "KSR Local",                  expressName: "Rajdhani Express",        currency: "₹", fareScale: 1 },
  bengaluru:    { metro: "Namma Metro",               bus: "BMTC",                 localTrain: "KSR Local",                  expressName: "Rajdhani Express",        currency: "₹", fareScale: 1 },
  chennai:      { metro: "Chennai Metro Rail",        bus: "MTC Bus",              localTrain: "Chennai Suburban Rail",       expressName: "Express Train",           currency: "₹", fareScale: 1 },
  kolkata:      { metro: "Kolkata Metro",             bus: "CTC Bus",              localTrain: "Kolkata Circular Rail",       expressName: "Duronto Express",         currency: "₹", fareScale: 1 },
  hyderabad:    { metro: "Hyderabad Metro Rail",      bus: "TSRTC Bus",            localTrain: "MMR Train",                  expressName: "Telangana Express",       currency: "₹", fareScale: 1 },
  pune:         { metro: "Pune Metro",                bus: "PMPML",                localTrain: "Pune Local",                 expressName: "Deccan Express",          currency: "₹", fareScale: 1 },
  ahmedabad:    { metro: "Ahmedabad Metro",           bus: "AMTS / BRTS",          localTrain: "Gujarat Local",              expressName: "Shatabdi Express",        currency: "₹", fareScale: 1 },
  jaipur:       { metro: "Jaipur Metro",              bus: "JCTSL Bus",            localTrain: "Rajasthan Rail",             expressName: "Ajmer Shatabdi",          currency: "₹", fareScale: 1 },
  lucknow:      { metro: "Lucknow Metro",             bus: "UPSRTC Bus",           localTrain: "UP State Rail",              expressName: "Gomti Express",           currency: "₹", fareScale: 1 },
  kochi:        { metro: "Kochi Metro",               bus: "KSRTC Bus",            localTrain: "Ernakulam Local",            expressName: "Kerala Express",          currency: "₹", fareScale: 1 },
  london:       { metro: "London Underground",        bus: "TfL Bus",              localTrain: "Overground / Elizabeth Line",expressName: "GWR / LNER",              currency: "£", fareScale: 0.009 },
  "new york":   { metro: "NYC Subway",                bus: "MTA Bus",              localTrain: "Metro-North / LIRR",         expressName: "Amtrak Northeast",        currency: "$", fareScale: 0.012 },
  paris:        { metro: "Métro de Paris",            bus: "RATP Bus",             localTrain: "RER",                        expressName: "TGV",                     currency: "€", fareScale: 0.011 },
  tokyo:        { metro: "Tokyo Metro",               bus: "Toei Bus",             localTrain: "JR Yamanote / Chuo Line",    expressName: "Shinkansen",              currency: "¥", fareScale: 1.2 },
  osaka:        { metro: "Osaka Metro",               bus: "Osaka City Bus",       localTrain: "JR Osaka Loop",              expressName: "Shinkansen Nozomi",       currency: "¥", fareScale: 1.2 },
  singapore:    { metro: "MRT (Mass Rapid Transit)", bus: "SBS Transit",          localTrain: "LRT",                        expressName: "KTM Intercity",           currency: "S$", fareScale: 0.01 },
  dubai:        { metro: "Dubai Metro (Red/Green)",  bus: "RTA Bus",              localTrain: "Dubai Tram",                 expressName: "Etihad Rail",             currency: "AED", fareScale: 0.044 },
  sydney:       { metro: "Sydney Metro",              bus: "Sydney Buses",         localTrain: "T-series Trains",            expressName: "NSW TrainLink",           currency: "A$", fareScale: 0.018 },
  melbourne:    { metro: "Melbourne Metro",           bus: "PTV Bus",              localTrain: "Metro Trains",               expressName: "V/Line",                  currency: "A$", fareScale: 0.018 },
  berlin:       { metro: "U-Bahn / S-Bahn",           bus: "BVG Bus",              localTrain: "S-Bahn",                     expressName: "ICE / IC",                currency: "€", fareScale: 0.011 },
  beijing:      { metro: "Beijing Subway",            bus: "Beijing Bus",          localTrain: "City Rail",                  expressName: "G-Series High-Speed",     currency: "¥", fareScale: 0.11 },
  shanghai:     { metro: "Shanghai Metro",            bus: "Shanghai Bus",         localTrain: "Maglev / Pujiang Line",      expressName: "C-Series High-Speed",     currency: "¥", fareScale: 0.11 },
  bangkok:      { metro: "BTS Skytrain",              bus: "BMTA Bus",             localTrain: "MRT Blue Line",              expressName: "Thai Railways (SRT)",     currency: "฿", fareScale: 0.33 },
  moscow:       { metro: "Moscow Metro",              bus: "Mosgortrans",          localTrain: "MCC / Suburban Rail",        expressName: "Lastochka Express",       currency: "₽", fareScale: 0.83 },
  toronto:      { metro: "TTC Subway",                bus: "TTC Bus",              localTrain: "GO Transit",                 expressName: "Via Rail",                currency: "C$", fareScale: 0.014 },
  chicago:      { metro: "CTA L Train",               bus: "CTA Bus",              localTrain: "Metra",                      expressName: "Amtrak",                  currency: "$", fareScale: 0.012 },
  "los angeles":{ metro: "LA Metro Rail",             bus: "LA Metro Bus",         localTrain: "Metrolink",                  expressName: "Amtrak Pacific Surfliner",currency: "$", fareScale: 0.012 },
  "san francisco":{ metro: "BART",                    bus: "Muni Bus",             localTrain: "Caltrain",                   expressName: "Amtrak Capitol Corridor", currency: "$", fareScale: 0.012 },
  amsterdam:    { metro: "Amsterdam Metro",           bus: "GVB Bus",              localTrain: "GVB Tram",                   expressName: "Intercity Direct",        currency: "€", fareScale: 0.011 },
  "kuala lumpur":{ metro: "Klang Valley MRT",         bus: "RapidKL Bus",          localTrain: "KTM Komuter",                expressName: "ETS Train",               currency: "RM", fareScale: 0.032 },
  jakarta:      { metro: "MRT Jakarta",               bus: "TransJakarta BRT",     localTrain: "KRL Commuter Line",          expressName: "Argo Bromo Express",      currency: "Rp", fareScale: 150 },
  cairo:        { metro: "Cairo Metro",               bus: "Cairo Bus",            localTrain: "Egyptian National Rail",     expressName: "Turbini Express",         currency: "EGP", fareScale: 0.37 },
  "sao paulo":  { metro: "São Paulo Metro",           bus: "SPTrans Bus",          localTrain: "CPTM",                       expressName: "Bala Viagem",             currency: "R$", fareScale: 0.059 },
  "mexico city":{ metro: "Mexico City Metro",         bus: "Metrobús",             localTrain: "Tren Suburbano",             expressName: "Ferromex",                currency: "MX$", fareScale: 0.21 },
  istanbul:     { metro: "Istanbul Metro (M1-M7)",    bus: "İETT Bus",             localTrain: "Marmaray",                   expressName: "Turkish State Railways",  currency: "₺", fareScale: 0.32 },
};

function getProfile(city: string, country: string): TransitProfile {
  const key = city.toLowerCase();
  for (const [k, v] of Object.entries(CITY_PROFILES)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  const cn = country.toLowerCase();
  let currency = "₹", fareScale = 1;
  if (["united states", "usa"].some(c => cn.includes(c)))                        { currency = "$";    fareScale = 0.012; }
  else if (["united kingdom","england","scotland"].some(c => cn.includes(c)))    { currency = "£";    fareScale = 0.009; }
  else if (["germany","france","spain","italy","netherlands","austria"].some(c => cn.includes(c))) { currency = "€"; fareScale = 0.011; }
  else if (["japan"].some(c => cn.includes(c)))                                  { currency = "¥";    fareScale = 1.2;  }
  else if (["china"].some(c => cn.includes(c)))                                  { currency = "¥";    fareScale = 0.11; }
  else if (["australia"].some(c => cn.includes(c)))                              { currency = "A$";   fareScale = 0.018;}
  else if (["canada"].some(c => cn.includes(c)))                                 { currency = "C$";   fareScale = 0.014;}
  else if (["singapore"].some(c => cn.includes(c)))                              { currency = "S$";   fareScale = 0.01; }
  else if (["uae","emirates"].some(c => cn.includes(c)))                         { currency = "AED";  fareScale = 0.044;}
  return { metro: "City Metro", bus: "City Bus", localTrain: "Regional Rail", expressName: "Express Train", currency, fareScale };
}

// ────────────────────────────────────────────────────────────────
// Real metro station data (key interchange / terminus names)
// ────────────────────────────────────────────────────────────────
const METRO_STATIONS: Record<string, string[][]> = {
  mumbai: [
    ["Versova","DN Nagar","Andheri","Western Exp Hwy","Ghatkopar"],
    ["Dahisar E","Kandivali E","Poisar","Goregaon E","Aarey","CSIA T2","Andheri E","Chakala","Marol Naka","MIDC","Seepz","Saki Naka"],
    ["Bandra","Kurla Complex","Mankhurd","Kanjurmarg","Thane"],
  ],
  delhi: [
    ["Samaypur Badli","Azadpur","Model Town","Kashmere Gate","Rajiv Chowk","Central Secretariat","Hauz Khas","Saket","Qutab Minar","HUDA City Centre"],
    ["Dilshad Garden","Seelampur","Kashmere Gate","Tis Hazari","Inderlok","Netaji Subhash Place","Pitampura","Rithala"],
    ["Noida Electronic City","Botanical Garden","Kalkaji Mandir","Nehru Place","Okhla","Sarita Vihar","Badarpur","Faridabad"],
    ["Janakpuri W","Uttam Nagar","Dwarka Sector-21","New Delhi","Yamuna Bank","Vaishali","Anand Vihar","Noida Sector 62"],
  ],
  bangalore: [
    ["Baiyappanahalli","Indiranagar","Halasuru","MG Road","Cubbon Park","Vidhana Soudha","Majestic","Magadi Road","Vijayanagar","Mysuru Road","Challaghatta"],
    ["Nagasandra","Peenya","Yeshwantpur","Majestic","National College","Lalbagh","Jayanagar","JP Nagar","Yelachenahalli","Silk Institute"],
  ],
  bengaluru: [
    ["Baiyappanahalli","Indiranagar","MG Road","Cubbon Park","Majestic","Magadi Road","Mysuru Road"],
    ["Nagasandra","Peenya","Yeshwantpur","Majestic","Lalbagh","Jayanagar","Silk Institute"],
  ],
  chennai: [
    ["Wimco Nagar","Tiruvottiyur","Tondiarpet","Washermanpet","Chennai Central","High Court","Government Estate","AG-DMS","Teynampet","Nandanam","Saidapet","Little Mount","Guindy","Alandur","St Thomas Mount"],
    ["Chennai Airport","Meenambakkam","Nanganallur","Alandur","Ekkaduthangal","Guindy","Chennai Central"],
  ],
  kolkata: [
    ["New Garia","Kavi Subhas","Netaji Bhawan","Rabindra Sarobar","Kalighat","Jatin Das Park","Netaji","Esplanade","Central","Chandni Chowk","MG Road","Girish Park","Belgachia","Shyambazar","Dum Dum"],
    ["Howrah Maidan","Howrah","Mahakaran","Esplanade","Sealdah","Salt Lake Sector V"],
  ],
  hyderabad: [
    ["Miyapur","KPHB Colony","Kukatpally","Balanagar","Erragadda","SR Nagar","Ameerpet","Punjagutta","Khairatabad","Lakdikapul","Nampally","MG Bus Station","Malakpet","Dilsukhnagar","LB Nagar"],
    ["Nagole","Uppal","Habsiguda","Secunderabad E","Paradise","Begumpet","Ameerpet","Madhura Nagar","Hi-Tech City","Raidurg"],
    ["JBS Parade Grounds","Secunderabad W","Begumpet","Ameerpet","Lakdikapul","MG Bus Station"],
  ],
  pune: [
    ["PCMC","Nashik Phata","Kasarwadi","Dapodi","Khadki","Range Hills","Shivajinagar","Civil Court","Budhwar Peth","Swargate"],
    ["Vanaz","Nal Stop","Garware College","Deccan Gymkhana","PMC","Civil Court","Swargate"],
  ],
  ahmedabad: [
    ["Vastral Gam","Nirant Cross Roads","Rabari Colony","Apparel Park","Amraiwadi","Rajpur","Gyaspur","Kalupur","Shahpur","Gheekanta","Ghee Kanta","Paldi","Bhuyangdev","Thaltej"],
  ],
  jaipur: [
    ["Mansarovar","New Aatish Market","Vivek Vihar","Shyam Nagar","Ram Nagar","Civil Lines","Railway Station","Sindhi Camp","Chandpole","Chand Pole","Badi Chaupar","Sojatia Farms"],
  ],
  kochi: [
    ["Aluva","Pulinchodu","Companypady","Ambattukavu","Muttom","Kalamassery","Pathadipalam","Edapally","Changampuzha Park","JLN Stadium","Kadavanthara","Elamkulam","Vyttila","Thaikoodam","Petta","High Court","MG Road","Maharaja's College","Ernakulam South","Kaloor"],
  ],
};

function pickMetroStations(city: string, distFraction: number): { from: string; to: string; line: string } {
  const key = city.toLowerCase();
  let lines: string[][] | undefined;
  for (const [k, v] of Object.entries(METRO_STATIONS)) {
    if (key.includes(k) || k.includes(key)) { lines = v; break; }
  }
  if (!lines || !lines.length) return { from: "origin station", to: "destination station", line: "" };
  const line = lines[Math.floor(Math.random() * lines.length)];
  if (line.length < 2) return { from: line[0], to: line[0], line: "" };
  const fromIdx = Math.min(Math.floor(distFraction * 0.35 * (line.length - 1)), line.length - 2);
  const toIdx   = Math.max(fromIdx + 1, Math.min(Math.floor(distFraction * 0.85 * (line.length - 1)) + Math.floor(Math.random() * 2), line.length - 1));
  return { from: line[fromIdx], to: line[toIdx], line: "" };
}

// ────────────────────────────────────────────────────────────────
// Route leg types
// ────────────────────────────────────────────────────────────────
export type TransportMode =
  | "walk" | "cycle" | "e_scooter" | "auto" | "cab"
  | "bus" | "metro" | "local_train" | "express_train" | "flight" | "ferry";

export interface RouteLeg {
  mode: TransportMode;
  description: string;
  duration: number;
  distanceKm: number;
  fareLabel: string;
  legWaypoints?: Array<{ lat: number; lng: number }>;
  changePoint?: { lat: number; lng: number };
}

function attachLegGeometry(
  legs: RouteLeg[],
  waypoints: Array<{ lat: number; lng: number }>,
): RouteLeg[] {
  const total = legs.reduce((s, l) => s + l.distanceKm, 0);
  if (!total || waypoints.length < 2) return legs;
  const n = waypoints.length;
  let idx = 0;
  return legs.map((leg, i) => {
    const frac    = leg.distanceKm / total;
    const endIdx  = i === legs.length - 1
      ? n - 1
      : Math.min(idx + Math.max(1, Math.round(frac * n)), n - 2);
    const slice   = waypoints.slice(idx, endIdx + 1);
    const legWaypoints = slice.length >= 2 ? slice : [waypoints[idx], waypoints[Math.min(idx + 1, n - 1)]];
    const changePoint  = legWaypoints[0];
    idx = endIdx;
    return { ...leg, legWaypoints, changePoint };
  });
}

function buildLegs(
  originLabel: string, destLabel: string,
  distKm: number, routeType: "fastest" | "cheapest" | "eco_friendly",
  profile: TransitProfile,
  city = "",
): RouteLeg[] {
  const { metro, bus, localTrain, expressName, currency, fareScale } = profile;
  const distFraction = Math.min(distKm / 50, 1);
  const ms = pickMetroStations(city, distFraction);

  const leg = (mode: TransportMode, desc: string, durMin: number, distK: number, fareInr: number): RouteLeg => ({
    mode, description: desc, duration: durMin, distanceKm: distK,
    fareLabel: `${currency}${Math.round(fareInr * fareScale)}`,
  });

  if (distKm <= 2) {
    if (routeType === "fastest")      return [leg("cab",      `Cab direct to ${destLabel}`,                      5,  distKm, 60)];
    if (routeType === "cheapest")     return [leg("walk",     `Walk to ${destLabel}`,                            Math.round(distKm * 13), distKm, 0)];
    return                                   [leg("e_scooter",`E-scooter / cycle to ${destLabel}`,               Math.round(distKm * 4),  distKm, 10)];
  }

  if (distKm <= 10) {
    if (routeType === "fastest") return [leg("auto", `Auto-rickshaw to ${destLabel}`, Math.round(distKm * 2.8), distKm, Math.round(distKm * 18 + 40))];
    if (routeType === "cheapest") return [
      leg("walk", `Walk to nearest bus stop`, 5, 0.4, 0),
      leg("bus",  `${bus} → ${destLabel}`,   Math.round(distKm * 4), distKm * 0.9, Math.round(distKm * 2.5 + 8)),
      leg("walk", `Walk to destination`,      3, 0.3, 0),
    ];
    return [
      leg("cycle",  `Cycle to ${ms.from} metro station`,           Math.round(distKm * 0.3 * 5), distKm * 0.3, 10),
      leg("metro",  `${metro}: ${ms.from} → ${ms.to} (2–3 stops)`,Math.round(distKm * 0.6 * 2.5), distKm * 0.6, Math.round(distKm * 4)),
      leg("walk",   `Walk to ${destLabel}`,                         4, 0.25, 0),
    ];
  }

  if (distKm <= 50) {
    const stops = Math.max(3, Math.round(distKm / 3));
    if (routeType === "fastest") return [
      leg("auto",  `Auto to ${ms.from} metro station`,             8, 1.5, 55),
      leg("metro", `${metro}: ${ms.from} → ${ms.to} (${stops} stops)`, Math.round(distKm * 1.8), distKm * 0.75, Math.round(distKm * 5 + 10)),
      leg("auto",  `Auto to ${destLabel}`,                         7, 1.5, 50),
    ];
    if (routeType === "cheapest") return [
      leg("walk", `Walk to bus stop`,                              5, 0.4, 0),
      leg("bus",  `${bus} (express) → ${destLabel}`,              Math.round(distKm * 3.2), distKm * 0.88, Math.round(distKm * 2.5 + 12)),
      leg("walk", `Walk to destination`,                           5, 0.4, 0),
    ];
    return [
      leg("walk",  `Walk to ${ms.from} metro station`,             7, 0.5, 0),
      leg("metro", `${metro}: ${ms.from} → ${ms.to} (${stops} stops)`, Math.round(distKm * 2), distKm * 0.7, Math.round(distKm * 4 + 10)),
      leg("bus",   `${bus} feeder to ${destLabel}`,                9, 1.5, 14),
      leg("walk",  `Walk to destination`,                          4, 0.3, 0),
    ];
  }

  if (distKm <= 250) {
    if (routeType === "fastest") return [
      leg("cab",           `Cab to railway station`,               22, 5, 160),
      leg("express_train", `${expressName}: ${originLabel} → ${destLabel}`, Math.round(distKm / 90 * 60), distKm * 0.9, Math.round(distKm * 3.5 + 80)),
      leg("auto",          `Auto to ${destLabel}`,                 14, 2.5, 85),
    ];
    if (routeType === "cheapest") return [
      leg("bus",         `${bus} to railway station`,              25, 4, 25),
      leg("local_train", `${localTrain}: ${originLabel} → ${destLabel}`, Math.round(distKm / 55 * 60), distKm, Math.round(distKm * 2 + 40)),
      leg("bus",         `City bus to ${destLabel}`,               16, 3, 20),
    ];
    return [
      leg("metro",       `${metro}: ${ms.from} → ${ms.to}`,       18, 6, 30),
      leg("local_train", `${localTrain}: ${originLabel} → ${destLabel}`, Math.round(distKm / 60 * 60), distKm, Math.round(distKm * 2.2 + 50)),
      leg("bus",         `City bus to ${destLabel}`,               13, 3, 18),
    ];
  }

  if (distKm <= 1000) {
    const flightMin = Math.round(distKm / 750 * 60) + 90;
    if (routeType === "fastest") return [
      leg("cab",           `Cab to airport`,                       38, 20, 420),
      leg("flight",        `Flight (${originLabel} → ${destLabel})`, flightMin, distKm, Math.round(distKm * 5 + 2200)),
      leg("metro",         `${metro} / taxi from airport`,         30, 15, 220),
    ];
    if (routeType === "cheapest") return [
      leg("bus",           `${bus} to railway station`,            22, 4, 22),
      leg("express_train", `${expressName} (${originLabel} → ${destLabel})`, Math.round(distKm / 80 * 60), distKm, Math.round(distKm * 1.8 + 200)),
      leg("auto",          `Auto to destination`,                  16, 3, 72),
    ];
    return [
      leg("metro",         `${metro} to central station`,          20, 7, 35),
      leg("express_train", `${expressName} – AC sleeper (${originLabel} → ${destLabel})`, Math.round(distKm / 75 * 60), distKm, Math.round(distKm * 1.5 + 180)),
      leg("bus",           `City bus to destination`,              18, 4, 22),
    ];
  }

  const flightMin = Math.round(distKm / 850 * 60) + 150;
  if (routeType === "fastest") return [
    leg("cab",    `Cab to international airport`,                  42, 22, 520),
    leg("flight", `Flight (${originLabel} → ${destLabel})`,       flightMin, distKm, Math.round(distKm * 5 + 6000)),
    leg("metro",  `Airport transit to destination`,               35, 20, 320),
  ];
  if (routeType === "cheapest") return [
    leg("bus",    `${bus} to airport`,                             50, 8, 65),
    leg("flight", `Budget flight (${originLabel} → ${destLabel})`, flightMin + 60, distKm, Math.round(distKm * 3 + 3500)),
    leg("bus",    `Airport bus to destination`,                   42, 12, 80),
  ];
  return [
    leg("metro",         `${metro} to central station`,           22, 6, 30),
    leg("express_train", `${expressName} – overnight (${originLabel} → ${destLabel})`, Math.round(distKm / 60 * 60), distKm, Math.round(distKm * 1.2 + 300)),
    leg("bus",           `City bus to destination`,               20, 5, 25),
  ];
}

// ────────────────────────────────────────────────────────────────
// Choose OSRM profile & geometry strategy per route type + distance
// ────────────────────────────────────────────────────────────────
async function resolveGeometry(
  from: Coords,
  to: Coords,
  distKm: number,
  routeType: "fastest" | "cheapest" | "eco_friendly",
): Promise<Array<{ lat: number; lng: number }>> {
  // Flights and very long hauls → smooth great-circle arc
  if (distKm > 500) return greatCircleArc(from, to, 80);

  // Pick OSRM profile per route intent
  const osrmProfile: OsrmProfile =
    routeType === "eco_friendly" && distKm <= 50 ? "cycling" :
    routeType === "eco_friendly"                 ? "driving" :
    "driving";

  return getRoadGeometry(from, to, osrmProfile);
}

// ────────────────────────────────────────────────────────────────
// POST /routes/optimize
// ────────────────────────────────────────────────────────────────
router.post("/routes/optimize", async (req, res) => {
  const parsed = OptimizeRouteBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const { origin, destination, originCoords, destinationCoords } = parsed.data;

  let fromGeo: Coords | null = originCoords ? { lat: originCoords.lat, lng: originCoords.lng } : null;
  let toGeo:   Coords | null = destinationCoords ? { lat: destinationCoords.lat, lng: destinationCoords.lng } : null;

  try {
    const [g1, g2] = await Promise.all([
      fromGeo ? Promise.resolve(fromGeo) : geocode(origin),
      toGeo   ? Promise.resolve(toGeo)   : geocode(destination),
    ]);
    fromGeo = g1; toGeo = g2;
  } catch { /* fall through */ }

  if (!fromGeo || !toGeo) {
    res.status(422).json({ error: "Could not resolve one or both locations. Please include a city or country name." });
    return;
  }

  const distKm = haversineKm(fromGeo, toGeo);
  const fromCity    = fromGeo.city    ?? origin.split(",")[0];
  const fromCountry = fromGeo.country ?? "";
  const toCity      = toGeo.city      ?? destination.split(",")[0];
  const profile     = getProfile(fromCity, fromCountry);

  const center = { lat: (fromGeo.lat + toGeo.lat) / 2, lng: (fromGeo.lng + toGeo.lng) / 2 };

  // Fetch road geometry for all 3 route types in parallel
  const routeTypes: Array<"fastest" | "cheapest" | "eco_friendly"> = ["fastest", "cheapest", "eco_friendly"];
  const [geomFastest, geomCheapest, geomEco] = await Promise.all(
    routeTypes.map(rt => resolveGeometry(fromGeo!, toGeo!, distKm, rt)),
  );
  const geoms = { fastest: geomFastest, cheapest: geomCheapest, eco_friendly: geomEco };

  const routes = routeTypes.map(rType => {
    const rawLegs    = buildLegs(fromCity, toCity, distKm, rType, profile, fromCity);
    const legs       = attachLegGeometry(rawLegs, geoms[rType]);
    const totalDur   = legs.reduce((s, l) => s + l.duration, 0);
    const totalDistKm = distKm * ({ fastest: 1, cheapest: 1.12, eco_friendly: 1.06 }[rType]);
    const congestion = ({ fastest: "medium", cheapest: "high", eco_friendly: "low" } as const)[rType];
    const co2factor  = { fastest: 192, cheapest: 140, eco_friendly: 55 }[rType];

    const totalFareNumeric = legs.reduce((s, l) => {
      const n = parseFloat(l.fareLabel.replace(/[^\d.]/g, ""));
      return s + (isNaN(n) ? 0 : n);
    }, 0);

    return {
      id: rType, type: rType,
      duration: totalDur,
      distance: Math.round(totalDistKm * 10) / 10,
      fare: { cab: Math.round(totalFareNumeric / profile.fareScale), public: Math.round(totalFareNumeric / profile.fareScale * 0.35) },
      fareFormatted: `${profile.currency}${Math.round(totalFareNumeric)}`,
      congestion,
      waypoints: geoms[rType],
      carbonFootprint: Math.round(distKm * co2factor),
      legs,
      modeSummary: legs.map(l => l.mode).join(" → "),
      description: legs.map(l => l.description).join(" → "),
    };
  });

  const weathers = ["Clear skies", "Partly cloudy", "Light rain expected", "Humid and warm", "Sunny"];
  res.json({
    origin, destination,
    fromCoords: fromGeo, toCoords: toGeo, center,
    distanceKm: Math.round(distKm),
    routes,
    currency: profile.currency,
    weather: weathers[Math.floor(Math.random() * weathers.length)],
    timestamp: new Date().toISOString(),
  });
});

export default router;
