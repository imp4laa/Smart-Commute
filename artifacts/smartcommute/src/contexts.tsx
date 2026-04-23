import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

// ── City data ─────────────────────────────────────────────────────
export interface City {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
  baseCommute: number;
  baseVehicles: number;
  zones: Array<{ label: string; area: string; intensity: number }>;
}

export const CITIES: City[] = [
  {
    name: "Mumbai", lat: 19.076, lng: 72.877, zoom: 12, baseCommute: 38, baseVehicles: 24,
    zones: [
      { label: "CST / Dadar Corridor",  area: "South Mumbai",   intensity: 0.95 },
      { label: "Bandra–Kurla Complex",  area: "Central",        intensity: 0.85 },
      { label: "Andheri / JVLR",        area: "West Suburbs",   intensity: 0.72 },
      { label: "Thane / Mulund",         area: "North-East",     intensity: 0.58 },
      { label: "Borivali / Dahisar",     area: "Far North",      intensity: 0.45 },
    ],
  },
  {
    name: "Delhi", lat: 28.679, lng: 77.213, zoom: 11, baseCommute: 45, baseVehicles: 32,
    zones: [
      { label: "Connaught Place / ITO",  area: "Central Delhi",  intensity: 0.92 },
      { label: "Lajpat Nagar / Nehru Pl",area: "South Delhi",    intensity: 0.80 },
      { label: "Noida / Greater Noida",  area: "NCR East",       intensity: 0.75 },
      { label: "Gurugram / NH-48",       area: "NCR South",      intensity: 0.88 },
      { label: "Rohini / Pitampura",     area: "North-West",     intensity: 0.55 },
    ],
  },
  {
    name: "Bangalore", lat: 12.972, lng: 77.594, zoom: 12, baseCommute: 52, baseVehicles: 28,
    zones: [
      { label: "MG Road / Brigade Road", area: "Central",        intensity: 0.90 },
      { label: "Whitefield / ITPL",      area: "East Tech",      intensity: 0.88 },
      { label: "Electronic City / HSR",  area: "South Tech",     intensity: 0.82 },
      { label: "Koramangala / Indiranagar",area:"Inner Ring",    intensity: 0.78 },
      { label: "Hebbal / Thanisandra",   area: "North",          intensity: 0.60 },
    ],
  },
  {
    name: "Chennai", lat: 13.082, lng: 80.270, zoom: 12, baseCommute: 35, baseVehicles: 20,
    zones: [
      { label: "Anna Salai / T. Nagar",  area: "Central",        intensity: 0.88 },
      { label: "OMR IT Corridor",        area: "South IT",       intensity: 0.84 },
      { label: "Ambattur / Padi",        area: "North-West",     intensity: 0.65 },
      { label: "Velachery / Sholinganallur",area:"South",        intensity: 0.70 },
      { label: "Mount Road / Guindy",    area: "Inner South",    intensity: 0.78 },
    ],
  },
  {
    name: "Kolkata", lat: 22.572, lng: 88.363, zoom: 12, baseCommute: 40, baseVehicles: 22,
    zones: [
      { label: "Park Street / BBD Bagh", area: "Central",        intensity: 0.90 },
      { label: "Salt Lake / Sector V",   area: "East IT",        intensity: 0.80 },
      { label: "Howrah Bridge Approach", area: "Howrah",         intensity: 0.95 },
      { label: "EM Bypass / Kasba",      area: "South",          intensity: 0.68 },
      { label: "Dum Dum / Barasat",      area: "North",          intensity: 0.55 },
    ],
  },
  {
    name: "Hyderabad", lat: 17.385, lng: 78.487, zoom: 12, baseCommute: 42, baseVehicles: 26,
    zones: [
      { label: "HITEC City / Gachibowli",area: "West IT",        intensity: 0.92 },
      { label: "Secunderabad / Banjara", area: "Central",        intensity: 0.85 },
      { label: "Old City / Charminar",   area: "South",          intensity: 0.75 },
      { label: "Kukatpally / KPHB",      area: "North-West",     intensity: 0.70 },
      { label: "LB Nagar / Dilsukhnagar",area: "South-East",     intensity: 0.60 },
    ],
  },
  {
    name: "Pune", lat: 18.520, lng: 73.856, zoom: 12, baseCommute: 32, baseVehicles: 18,
    zones: [
      { label: "Shivajinagar / FC Road", area: "Central",        intensity: 0.85 },
      { label: "Hinjewadi IT Park",      area: "West IT",        intensity: 0.90 },
      { label: "Kothrud / Karve Road",   area: "West",           intensity: 0.78 },
      { label: "Magarpatta / Hadapsar",  area: "East",           intensity: 0.72 },
      { label: "Pimpri-Chinchwad",       area: "North",          intensity: 0.65 },
    ],
  },
  {
    name: "Ahmedabad", lat: 23.022, lng: 72.571, zoom: 12, baseCommute: 28, baseVehicles: 16,
    zones: [
      { label: "CG Road / Navrangpura",  area: "Central",        intensity: 0.80 },
      { label: "SG Highway",            area: "West Corridor",  intensity: 0.88 },
      { label: "Maninagar / Isanpur",    area: "East",           intensity: 0.65 },
      { label: "Vastrapur / Satellite",  area: "West",           intensity: 0.75 },
      { label: "Naroda / Odhav",         area: "North-East Ind.",intensity: 0.58 },
    ],
  },
  {
    name: "Jaipur", lat: 26.912, lng: 75.787, zoom: 12, baseCommute: 25, baseVehicles: 14,
    zones: [
      { label: "MI Road / Sindhi Camp",  area: "Central",        intensity: 0.78 },
      { label: "Malviya Nagar / Vaishali",area:"South",          intensity: 0.70 },
      { label: "Mansarovar / Jagatpura", area: "South-East",     intensity: 0.60 },
      { label: "Tonk Road",              area: "South Corridor", intensity: 0.65 },
      { label: "Ajmer Road / Sodala",    area: "West",           intensity: 0.55 },
    ],
  },
  {
    name: "Kochi", lat: 9.939, lng: 76.263, zoom: 12, baseCommute: 30, baseVehicles: 15,
    zones: [
      { label: "MG Road / Marine Drive", area: "Central",        intensity: 0.82 },
      { label: "Kakkanad / Infopark",    area: "East IT",        intensity: 0.85 },
      { label: "Edapally / NH-66",       area: "North Junction", intensity: 0.90 },
      { label: "Aluva / Angamaly",       area: "North",          intensity: 0.65 },
      { label: "Vyttila / Palarivattom", area: "Hub Junction",   intensity: 0.78 },
    ],
  },
];

// ── Theme context ──────────────────────────────────────────────────
interface ThemeCtx { dark: boolean; toggleDark: () => void }
export const ThemeContext = createContext<ThemeCtx>({ dark: false, toggleDark: () => {} });
export const useTheme = () => useContext(ThemeContext);

// ── City context ───────────────────────────────────────────────────
interface CityCtx { city: City; setCity: (c: City) => void }
export const CityContext = createContext<CityCtx>({ city: CITIES[0], setCity: () => {} });
export const useCity = () => useContext(CityContext);

// ── Map style context ───────────────────────────────────────────────
export type MapStyle = "standard" | "simple" | "dark";
interface MapStyleCtx { mapStyle: MapStyle; setMapStyle: (s: MapStyle) => void }
export const MapStyleContext = createContext<MapStyleCtx>({ mapStyle: "standard", setMapStyle: () => {} });
export const useMapStyle = () => useContext(MapStyleContext);

// ── Providers ──────────────────────────────────────────────────────
export function AppProviders({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("sc_dark") === "1"; } catch { return false; }
  });
  const [city, setCity] = useState<City>(() => {
    try {
      const saved = localStorage.getItem("sc_city");
      if (saved) return CITIES.find(c => c.name === saved) ?? CITIES[0];
    } catch {}
    return CITIES[0];
  });
  const [mapStyle, setMapStyleState] = useState<MapStyle>(() => {
    try { return (localStorage.getItem("sc_mapstyle") as MapStyle) || "standard"; } catch { return "standard"; }
  });

  const toggleDark = () => setDark(d => {
    const next = !d;
    try { localStorage.setItem("sc_dark", next ? "1" : "0"); } catch {}
    return next;
  });

  const handleSetCity = (c: City) => {
    setCity(c);
    try { localStorage.setItem("sc_city", c.name); } catch {}
  };

  const handleSetMapStyle = (s: MapStyle) => {
    setMapStyleState(s);
    try { localStorage.setItem("sc_mapstyle", s); } catch {}
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <ThemeContext.Provider value={{ dark, toggleDark }}>
      <CityContext.Provider value={{ city, setCity: handleSetCity }}>
        <MapStyleContext.Provider value={{ mapStyle, setMapStyle: handleSetMapStyle }}>
          {children}
        </MapStyleContext.Provider>
      </CityContext.Provider>
    </ThemeContext.Provider>
  );
}
