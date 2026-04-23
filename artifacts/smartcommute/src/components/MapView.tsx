import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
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

// ── Vehicle icons ─────────────────────────────────────────────────
const makeIcon = (bg: string, letter: string) =>
  L.divIcon({
    html: `<div style="background:${bg};color:white;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">${letter}</div>`,
    className: "",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const busIcon   = makeIcon("#3B82F6", "B");
const metroIcon = makeIcon("#8B5CF6", "M");
const autoIcon  = makeIcon("#F59E0B", "A");

const reportIcon = (color: string) =>
  L.divIcon({
    html: `<div style="background:${color};width:18px;height:18px;border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
    className: "",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

const pinIcon = (color: string) =>
  L.divIcon({
    html: `<div style="width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:18px solid ${color};filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4))"></div>`,
    className: "",
    iconSize: [16, 18],
    iconAnchor: [8, 18],
  });

const routeColors = { fastest: "#3B82F6", cheapest: "#F59E0B", eco_friendly: "#10B981" };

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
interface RouteOption {
  id: string; type: "fastest" | "cheapest" | "eco_friendly";
  waypoints: Array<{ lat: number; lng: number }>; duration: number; distance: number;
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

// ── Map controller: fit bounds to selected route ──────────────────
function MapController({
  center, routes, selectedRoute, fromCoords, toCoords,
}: {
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

// ── Tile layer switcher ───────────────────────────────────────────
function ActiveTileLayer({ mapStyle }: { mapStyle: MapStyle }) {
  const tile = TILES[mapStyle];
  return <TileLayer key={mapStyle} url={tile.url} attribution={tile.attribution} />;
}

// ── Main MapView component ────────────────────────────────────────
export function MapView({
  vehicles = [], reports = [], routes = [],
  selectedRoute, center, fromCoords, toCoords,
  mapStyle = "standard",
}: MapViewProps) {
  const catColor = (cat: string) =>
    ({ overspeeding: "#EF4444", wrong_side: "#F97316", no_helmet: "#EAB308", no_seatbelt: "#8B5CF6", other: "#6B7280" }[cat] ?? "#6B7280");

  const vehicleIcon = (type: string) =>
    type === "bus" ? busIcon : type === "metro" ? metroIcon : autoIcon;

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

      {/* ── Route polylines (unselected behind, selected on top) ── */}
      {routes.filter(r => r.id !== selectedRoute).map(route => {
        const color = routeColors[route.type] ?? "#3B82F6";
        return (
          <Polyline
            key={route.id}
            positions={route.waypoints.map(w => [w.lat, w.lng] as [number, number])}
            pathOptions={{ color, weight: 3, opacity: 0.4, dashArray: "10, 6" }}
          >
            <Popup>
              <div className="text-sm font-medium capitalize">{route.type.replace("_", " ")} Route</div>
              <div className="text-xs text-gray-500">{route.duration} min · {route.distance.toFixed(1)} km</div>
            </Popup>
          </Polyline>
        );
      })}

      {routes.filter(r => r.id === selectedRoute).map(route => {
        const color = routeColors[route.type] ?? "#3B82F6";
        return (
          <Polyline
            key={`sel-${route.id}`}
            positions={route.waypoints.map(w => [w.lat, w.lng] as [number, number])}
            pathOptions={{ color, weight: 6, opacity: 0.95 }}
          >
            <Popup>
              <div className="text-sm font-medium capitalize">{route.type.replace("_", " ")} Route</div>
              <div className="text-xs text-gray-500">{route.duration} min · {route.distance.toFixed(1)} km</div>
            </Popup>
          </Polyline>
        );
      })}

      {/* ── Origin / Destination pins ────────────────────────── */}
      {fromCoords && (
        <Marker position={[fromCoords.lat, fromCoords.lng]} icon={pinIcon("#22C55E")}>
          <Popup><div className="text-sm font-semibold text-green-700">Origin</div></Popup>
        </Marker>
      )}
      {toCoords && (
        <Marker position={[toCoords.lat, toCoords.lng]} icon={pinIcon("#EF4444")}>
          <Popup><div className="text-sm font-semibold text-red-600">Destination</div></Popup>
        </Marker>
      )}

      {/* ── Transit vehicles ─────────────────────────────────── */}
      {vehicles.map(v => (
        <Marker key={v.id} position={[v.location.lat, v.location.lng]} icon={vehicleIcon(v.type)}>
          <Popup>
            <div className="text-sm font-semibold">{v.route}</div>
            <div className="text-xs text-gray-500 mt-1">Next: {v.nextStop} ({v.etaMinutes} min)</div>
            <div className="text-xs text-gray-500">Occupancy: {v.occupancy}</div>
            <div className="text-xs text-gray-500">Speed: {Math.round(v.speed)} km/h</div>
          </Popup>
        </Marker>
      ))}

      {/* ── Violation reports ────────────────────────────────── */}
      {reports.map(r => (
        <Marker key={r.id} position={[r.location.lat, r.location.lng]} icon={reportIcon(catColor(r.category))}>
          <Popup>
            <div className="text-sm font-semibold capitalize">{r.category.replace("_", " ")}</div>
            <div className="text-xs text-gray-500 mt-1">{r.description}</div>
            <div className="text-xs text-gray-400">{r.address}</div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
