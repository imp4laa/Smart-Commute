import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";

// Fix leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const busIcon = L.divIcon({
  html: `<div style="background:#3B82F6;color:white;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">B</div>`,
  className: "",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const metroIcon = L.divIcon({
  html: `<div style="background:#8B5CF6;color:white;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">M</div>`,
  className: "",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const autoIcon = L.divIcon({
  html: `<div style="background:#F59E0B;color:white;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">A</div>`,
  className: "",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const reportIcon = (color: string) => L.divIcon({
  html: `<div style="background:${color};width:20px;height:20px;border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
  className: "",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const routeColors = {
  fastest: "#3B82F6",
  cheapest: "#F59E0B",
  eco_friendly: "#10B981",
};

interface TransitVehicle {
  id: string;
  type: "bus" | "metro" | "auto";
  route: string;
  location: { lat: number; lng: number };
  speed: number;
  occupancy: "low" | "medium" | "high";
  nextStop: string;
  etaMinutes: number;
}

interface Report {
  id: string;
  category: string;
  description: string;
  location: { lat: number; lng: number };
  address: string;
}

interface RouteOption {
  id: string;
  type: "fastest" | "cheapest" | "eco_friendly";
  waypoints: Array<{ lat: number; lng: number }>;
  duration: number;
  distance: number;
}

interface MapViewProps {
  vehicles?: TransitVehicle[];
  reports?: Report[];
  routes?: RouteOption[];
  selectedRoute?: string | null;
  center?: [number, number];
}

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 13, { animate: true });
  }, [center, map]);
  return null;
}

export function MapView({ vehicles = [], reports = [], routes = [], selectedRoute, center }: MapViewProps) {
  const getCategoryColor = (cat: string) => {
    const colors: Record<string, string> = {
      overspeeding: "#EF4444",
      wrong_side: "#F97316",
      no_helmet: "#EAB308",
      no_seatbelt: "#8B5CF6",
      other: "#6B7280",
    };
    return colors[cat] ?? "#6B7280";
  };

  const getVehicleIcon = (type: string) => {
    if (type === "bus") return busIcon;
    if (type === "metro") return metroIcon;
    return autoIcon;
  };

  const getOccupancyLabel = (o: string) => ({ low: "Low", medium: "Medium", high: "High" }[o] ?? o);

  return (
    <MapContainer
      center={center ?? [19.076, 72.877]}
      zoom={13}
      style={{ width: "100%", height: "100%" }}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {center && <RecenterMap center={center} />}

      {/* Route polylines */}
      {routes.map(route => {
        const color = routeColors[route.type] ?? "#3B82F6";
        const isSelected = selectedRoute === route.id;
        const positions: [number, number][] = route.waypoints.map(w => [w.lat, w.lng]);
        return (
          <Polyline
            key={route.id}
            positions={positions}
            pathOptions={{
              color,
              weight: isSelected ? 6 : 4,
              opacity: isSelected ? 1 : 0.5,
              dashArray: isSelected ? undefined : "8, 4",
            }}
          >
            <Popup>
              <div className="text-sm font-medium capitalize">{route.type.replace("_", " ")} Route</div>
              <div className="text-xs text-gray-500">{route.duration} min · {route.distance.toFixed(1)} km</div>
            </Popup>
          </Polyline>
        );
      })}

      {/* Transit vehicles */}
      {vehicles.map(v => (
        <Marker
          key={v.id}
          position={[v.location.lat, v.location.lng]}
          icon={getVehicleIcon(v.type)}
        >
          <Popup>
            <div className="text-sm font-semibold">{v.route}</div>
            <div className="text-xs text-gray-500 mt-1">Next: {v.nextStop} ({v.etaMinutes} min)</div>
            <div className="text-xs text-gray-500">Occupancy: {getOccupancyLabel(v.occupancy)}</div>
            <div className="text-xs text-gray-500">Speed: {Math.round(v.speed)} km/h</div>
          </Popup>
        </Marker>
      ))}

      {/* Reports */}
      {reports.map(r => (
        <Marker
          key={r.id}
          position={[r.location.lat, r.location.lng]}
          icon={reportIcon(getCategoryColor(r.category))}
        >
          <Popup>
            <div className="text-sm font-semibold">{r.category.replace("_", " ")}</div>
            <div className="text-xs text-gray-500 mt-1">{r.description}</div>
            <div className="text-xs text-gray-400">{r.address}</div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
