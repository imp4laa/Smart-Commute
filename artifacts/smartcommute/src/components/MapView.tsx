import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap } from "react-leaflet";
import L from "leaflet";

// Fix leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ── Tile layer definitions ────────────────────────────────────────
export type MapStyle = "standard" | "simple" | "dark";

const TILES: Record<MapStyle, { url: string; attribution: string }> = {
  standard: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  simple: {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
  },
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
  },
};

// ── Per-mode colors, dash patterns, weights ───────────────────────
const MODE_COLOR: Record<string, string> = {
  walk:          "#9CA3AF",
  cycle:         "#10B981",
  e_scooter:     "#8B5CF6",
  auto:          "#F59E0B",
  cab:           "#EF4444",
  bus:           "#3B82F6",
  metro:         "#7C3AED",
  local_train:   "#0EA5E9",
  express_train: "#DC2626",
  flight:        "#1D4ED8",
  ferry:         "#0D9488",
};

const MODE_DASH: Record<string, string | undefined> = {
  walk:    "5, 6",
  cycle:   "10, 5",
  flight:  "14, 8",
};

const MODE_WEIGHT: Record<string, number> = {
  walk: 3, cycle: 4, e_scooter: 5, auto: 5, cab: 5,
  bus: 6, metro: 7, local_train: 7, express_train: 7, flight: 4, ferry: 5,
};

const MODE_LABEL: Record<string, string> = {
  walk: "Walk", cycle: "Cycle", e_scooter: "E-Scooter", auto: "Auto",
  cab: "Cab", bus: "Bus", metro: "Metro", local_train: "Train",
  express_train: "Express", flight: "Flight", ferry: "Ferry",
};

const MODE_ICON_CHAR: Record<string, string> = {
  walk: "🚶", cycle: "🚲", e_scooter: "🛴", auto: "🛺",
  cab: "🚕", bus: "🚌", metro: "🚇", local_train: "🚆",
  express_train: "🚄", flight: "✈️", ferry: "⛴️",
};

// ── Icons ─────────────────────────────────────────────────────────
const makeVehicleIcon = (bg: string, letter: string) =>
  L.divIcon({
    html: `<div style="background:${bg};color:white;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">${letter}</div>`,
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const busIcon   = makeVehicleIcon("#3B82F6", "B");
const metroIcon = makeVehicleIcon("#7C3AED", "M");
const autoIcon  = makeVehicleIcon("#F59E0B", "A");

const pinIcon = (color: string) =>
  L.divIcon({
    html: `<div style="width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:20px solid ${color};filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4))"></div>`,
    className: "",
    iconSize: [16, 20],
    iconAnchor: [8, 20],
  });

/** Transition marker: coloured circle with mode emoji */
const transitionIcon = (mode: string) => {
  const color = MODE_COLOR[mode] ?? "#6B7280";
  const char  = MODE_ICON_CHAR[mode] ?? "•";
  return L.divIcon({
    html: `<div style="background:${color};width:26px;height:26px;border-radius:50%;border:2.5px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1">${char}</div>`,
    className: "",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
};

/** Origin/destination diamond pin with letter */
const terminalIcon = (color: string, letter: string) =>
  L.divIcon({
    html: `<div style="background:${color};color:white;width:30px;height:30px;border-radius:50%;border:3px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800">${letter}</div>`,
    className: "",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

// ── Report / accident icons ───────────────────────────────────────
const ACCIDENT_CATEGORIES = new Set(["overspeeding", "wrong_side", "accident"]);

const reportIcon = (color: string, pulse: boolean) => {
  const pulseStyle = pulse
    ? `<style>@keyframes scpulse{0%,100%{transform:scale(1);opacity:.5}50%{transform:scale(2.2);opacity:.12}}</style><div style="position:absolute;inset:-5px;border-radius:50%;background:${color};animation:scpulse 2s ease-in-out infinite"></div>`
    : "";
  return L.divIcon({
    html: `<div style="position:relative;width:20px;height:20px">${pulseStyle}<div style="position:absolute;inset:0;background:${color};border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div></div>`,
    className: "",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
};

const CAT_COLOR: Record<string, string> = {
  overspeeding: "#EF4444",
  wrong_side:   "#F97316",
  accident:     "#DC2626",
  no_helmet:    "#EAB308",
  no_seatbelt:  "#8B5CF6",
  pothole:      "#A16207",
  other:        "#6B7280",
};

// ── Types ─────────────────────────────────────────────────────────
interface TransitVehicle {
  id: string; type: "bus" | "metro" | "auto"; route: string;
  location: { lat: number; lng: number }; speed: number;
  occupancy: "low" | "medium" | "high"; nextStop: string; etaMinutes: number;
}
interface Report {
  id: string; category: string; description: string;
  location: { lat: number; lng: number }; address: string;
}
interface RouteLeg {
  mode: string;
  description: string;
  duration: number;
  distanceKm: number;
  fareLabel: string;
  legWaypoints?: Array<{ lat: number; lng: number }>;
  changePoint?: { lat: number; lng: number };
}
interface RouteOption {
  id: string; type: "fastest" | "cheapest" | "eco_friendly";
  waypoints: Array<{ lat: number; lng: number }>;
  duration: number; distance: number;
  legs?: RouteLeg[];
}
interface MapViewProps {
  vehicles?: TransitVehicle[];
  reports?: Report[];
  routes?: RouteOption[];
  selectedRoute?: string | null;
  center?: [number, number];
  fromCoords?: { lat: number; lng: number };
  toCoords?: { lat: number; lng: number };
  mapStyle?: MapStyle;
}

// ── Map controller ────────────────────────────────────────────────
function MapController({ center, routes, selectedRoute, fromCoords, toCoords }: {
  center?: [number, number];
  routes: RouteOption[];
  selectedRoute?: string | null;
  fromCoords?: { lat: number; lng: number };
  toCoords?: { lat: number; lng: number };
}) {
  const map = useMap();

  useEffect(() => {
    const route = routes.find(r => r.id === selectedRoute);
    if (route && route.waypoints.length >= 2) {
      const bounds = L.latLngBounds(route.waypoints.map(w => [w.lat, w.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 15, animate: true });
    } else if (center) {
      map.setView(center, 13, { animate: true });
    }
  }, [selectedRoute, center, routes, map]);

  useEffect(() => {
    if (fromCoords && toCoords) {
      const bounds = L.latLngBounds([
        [fromCoords.lat, fromCoords.lng],
        [toCoords.lat,   toCoords.lng],
      ]);
      map.fitBounds(bounds, { padding: [80, 80], maxZoom: 15, animate: true });
    }
  }, [fromCoords, toCoords, map]);

  return null;
}

function ActiveTileLayer({ mapStyle }: { mapStyle: MapStyle }) {
  const tile = TILES[mapStyle];
  return <TileLayer key={mapStyle} url={tile.url} attribution={tile.attribution} />;
}

// ── Multi-colour leg renderer ─────────────────────────────────────
function RouteLegLines({ route, isSelected }: { route: RouteOption; isSelected: boolean }) {
  const legs = route.legs ?? [];
  const alpha = isSelected ? 1 : 0.3;

  if (!legs.length || !legs[0].legWaypoints) {
    // Fallback: single-colour full route
    const color = { fastest: "#3B82F6", cheapest: "#F59E0B", eco_friendly: "#10B981" }[route.type] ?? "#3B82F6";
    return (
      <Polyline
        positions={route.waypoints.map(w => [w.lat, w.lng] as [number, number])}
        pathOptions={{ color, weight: isSelected ? 6 : 3, opacity: alpha, dashArray: isSelected ? undefined : "10, 6" }}
      />
    );
  }

  return (
    <>
      {legs.map((leg, i) => {
        const pts = (leg.legWaypoints ?? []).map(w => [w.lat, w.lng] as [number, number]);
        if (pts.length < 2) return null;
        const color  = MODE_COLOR[leg.mode] ?? "#6B7280";
        const dash   = isSelected ? MODE_DASH[leg.mode] : "10, 6";
        const weight = isSelected ? (MODE_WEIGHT[leg.mode] ?? 5) : 3;
        return (
          <Polyline
            key={`${route.id}-leg-${i}`}
            positions={pts}
            pathOptions={{ color, weight, opacity: alpha, dashArray: dash, lineCap: "round", lineJoin: "round" }}
          >
            {isSelected && (
              <Popup>
                <div style={{ minWidth: 180 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 18 }}>{MODE_ICON_CHAR[leg.mode] ?? "•"}</span>
                    <span style={{ fontWeight: 700, fontSize: 13, color }}>{MODE_LABEL[leg.mode] ?? leg.mode}</span>
                  </div>
                  <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.4 }}>{leg.description}</div>
                  <div style={{ fontSize: 11, color: "#9CA3AF", marginTop: 4, display: "flex", gap: 10 }}>
                    <span>{leg.duration} min</span>
                    {leg.distanceKm > 0 && <span>{leg.distanceKm.toFixed(1)} km</span>}
                    {leg.fareLabel && leg.fareLabel !== "₹0" && <span>{leg.fareLabel}</span>}
                  </div>
                </div>
              </Popup>
            )}
          </Polyline>
        );
      })}
    </>
  );
}

// ── Transition markers at mode-change points ──────────────────────
function TransitionMarkers({ route }: { route: RouteOption }) {
  const legs = route.legs ?? [];
  // Show transition marker at the START of each leg (except the first, which is the origin pin)
  return (
    <>
      {legs.slice(1).map((leg, i) => {
        const pt = leg.changePoint;
        if (!pt) return null;
        const label = MODE_LABEL[leg.mode] ?? leg.mode;
        const color = MODE_COLOR[leg.mode] ?? "#6B7280";
        return (
          <Marker key={`trans-${route.id}-${i}`} position={[pt.lat, pt.lng]} icon={transitionIcon(leg.mode)}>
            <Popup>
              <div style={{ minWidth: 190 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ fontWeight: 700, fontSize: 13 }}>Board {label}</span>
                </div>
                <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.5 }}>{leg.description}</div>
                <div style={{ fontSize: 11, color: "#9CA3AF", marginTop: 4 }}>
                  {leg.duration} min · {leg.distanceKm.toFixed(1)} km
                  {leg.fareLabel && leg.fareLabel !== "₹0" ? ` · ${leg.fareLabel}` : ""}
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

// ── Main MapView ──────────────────────────────────────────────────
export function MapView({
  vehicles = [], reports = [], routes = [],
  selectedRoute, center, fromCoords, toCoords,
  mapStyle = "standard",
}: MapViewProps) {
  const vehicleIcon = (type: string) =>
    type === "bus" ? busIcon : type === "metro" ? metroIcon : autoIcon;

  const catLabel: Record<string, string> = {
    overspeeding: "Overspeeding Zone",
    wrong_side:   "Wrong-Side Driving",
    accident:     "Accident-Prone Area",
    no_helmet:    "No Helmet Violation",
    no_seatbelt:  "No Seatbelt Violation",
    pothole:      "Pothole / Road Hazard",
    other:        "Traffic Violation",
  };

  const selected = routes.find(r => r.id === selectedRoute);
  const others   = routes.filter(r => r.id !== selectedRoute);

  return (
    <MapContainer
      center={center ?? [20.5937, 78.9629]}
      zoom={center ? 13 : 5}
      style={{ width: "100%", height: "100%" }}
      zoomControl={true}
    >
      <ActiveTileLayer mapStyle={mapStyle} />

      <MapController
        center={center}
        routes={routes}
        selectedRoute={selectedRoute}
        fromCoords={fromCoords}
        toCoords={toCoords}
      />

      {/* ── Non-selected routes (dim, dashed, single segment) ── */}
      {others.map(route => (
        <RouteLegLines key={route.id} route={route} isSelected={false} />
      ))}

      {/* ── Selected route — multi-colour legs ────────────────── */}
      {selected && (
        <>
          <RouteLegLines route={selected} isSelected={true} />
          <TransitionMarkers route={selected} />
        </>
      )}

      {/* ── Origin / Destination pins ─────────────────────────── */}
      {fromCoords && (
        <Marker position={[fromCoords.lat, fromCoords.lng]} icon={terminalIcon("#22C55E", "A")}>
          <Popup>
            <div style={{ fontWeight: 700, color: "#16A34A", fontSize: 13 }}>📍 Origin</div>
          </Popup>
        </Marker>
      )}
      {toCoords && (
        <Marker position={[toCoords.lat, toCoords.lng]} icon={terminalIcon("#EF4444", "B")}>
          <Popup>
            <div style={{ fontWeight: 700, color: "#DC2626", fontSize: 13 }}>🏁 Destination</div>
          </Popup>
        </Marker>
      )}

      {/* ── Live transit vehicles ─────────────────────────────── */}
      {vehicles.map(v => (
        <Marker key={v.id} position={[v.location.lat, v.location.lng]} icon={vehicleIcon(v.type)}>
          <Popup>
            <div style={{ minWidth: 160 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{v.route}</div>
              <div style={{ fontSize: 11, color: "#6B7280", marginTop: 4 }}>
                Next stop: <b>{v.nextStop}</b> ({v.etaMinutes} min)
              </div>
              <div style={{ fontSize: 11, color: "#6B7280" }}>Occupancy: {v.occupancy}</div>
              <div style={{ fontSize: 11, color: "#6B7280" }}>Speed: {Math.round(v.speed)} km/h</div>
            </div>
          </Popup>
        </Marker>
      ))}

      {/* ── Violation / accident reports ──────────────────────── */}
      {reports.map(r => {
        const isAccident = ACCIDENT_CATEGORIES.has(r.category);
        const color = CAT_COLOR[r.category] ?? "#6B7280";
        return (
          <Marker
            key={r.id}
            position={[r.location.lat, r.location.lng]}
            icon={reportIcon(color, isAccident)}
          >
            <Popup>
              <div style={{ minWidth: 180 }}>
                {isAccident && (
                  <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 6, padding: "4px 8px", marginBottom: 6, fontSize: 11, fontWeight: 700, color: "#DC2626" }}>
                    ⚠️ Accident-Prone Area
                  </div>
                )}
                <div style={{ fontWeight: 700, fontSize: 13, color, marginBottom: 3 }}>
                  {catLabel[r.category] ?? r.category.replace(/_/g, " ")}
                </div>
                <div style={{ fontSize: 12, color: "#374151", marginBottom: 3 }}>{r.description}</div>
                <div style={{ fontSize: 11, color: "#9CA3AF" }}>📍 {r.address}</div>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* ── Accident-prone zone halos (red circles around high-risk reports) ── */}
      {reports
        .filter(r => ACCIDENT_CATEGORIES.has(r.category))
        .map(r => (
          <Circle
            key={`halo-${r.id}`}
            center={[r.location.lat, r.location.lng]}
            radius={180}
            pathOptions={{ color: "#EF4444", fillColor: "#EF4444", fillOpacity: 0.08, weight: 1.5, opacity: 0.4, dashArray: "4, 4" }}
          />
        ))}
    </MapContainer>
  );
}
