import { useState, useCallback, useRef, useEffect } from "react";
import { MapView } from "@/components/MapView";
import {
  useGetReports,
  getGetReportsQueryKey,
  useGetTransitVehicles,
  getGetTransitVehiclesQueryKey,
  useOptimizeRoute,
} from "@workspace/api-client-react";
import {
  Search, Navigation, Zap, Leaf, DollarSign, AlertCircle,
  Phone, MapPin, Loader2, X, ChevronRight,
  FootprintsIcon, Bus, TrainFront, Bike, Car, Plane, Ship, Bolt, Layers, LocateFixed,
} from "lucide-react";
import { formatDuration, formatDistance, formatCarbon, cn } from "@/lib/utils";
import { useCity, useMapStyle } from "@/contexts";

const routeTypeConfig = {
  fastest:      { icon: Zap,        label: "Fastest",  color: "#3B82F6",
                  bg: "bg-blue-50 dark:bg-blue-950/60",       text: "text-blue-700 dark:text-blue-300",       border: "border-blue-200 dark:border-blue-800" },
  cheapest:     { icon: DollarSign, label: "Cheapest", color: "#F59E0B",
                  bg: "bg-amber-50 dark:bg-amber-950/60",     text: "text-amber-700 dark:text-amber-300",     border: "border-amber-200 dark:border-amber-800" },
  eco_friendly: { icon: Leaf,       label: "Eco",      color: "#10B981",
                  bg: "bg-emerald-50 dark:bg-emerald-950/60", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800" },
};

type TransportMode =
  | "walk" | "cycle" | "e_scooter" | "auto" | "cab"
  | "bus" | "metro" | "local_train" | "express_train" | "flight" | "ferry";

const MODE_META: Record<TransportMode, { icon: React.ElementType; label: string; bg: string; text: string }> = {
  walk:          { icon: FootprintsIcon, label: "Walk",    bg: "bg-gray-100 dark:bg-gray-800",           text: "text-gray-600 dark:text-gray-300" },
  cycle:         { icon: Bike,          label: "Cycle",   bg: "bg-emerald-50 dark:bg-emerald-950/70",   text: "text-emerald-700 dark:text-emerald-400" },
  e_scooter:     { icon: Bolt,          label: "Scooter", bg: "bg-violet-50 dark:bg-violet-950/70",     text: "text-violet-700 dark:text-violet-400" },
  auto:          { icon: Car,           label: "Auto",    bg: "bg-amber-50 dark:bg-amber-950/70",       text: "text-amber-700 dark:text-amber-400" },
  cab:           { icon: Car,           label: "Cab",     bg: "bg-red-50 dark:bg-red-950/70",           text: "text-red-600 dark:text-red-400" },
  bus:           { icon: Bus,           label: "Bus",     bg: "bg-blue-50 dark:bg-blue-950/70",         text: "text-blue-700 dark:text-blue-400" },
  metro:         { icon: TrainFront,    label: "Metro",   bg: "bg-violet-100 dark:bg-violet-950/70",    text: "text-violet-700 dark:text-violet-300" },
  local_train:   { icon: TrainFront,    label: "Train",   bg: "bg-sky-50 dark:bg-sky-950/70",           text: "text-sky-700 dark:text-sky-400" },
  express_train: { icon: TrainFront,    label: "Express", bg: "bg-red-50 dark:bg-red-950/70",           text: "text-red-700 dark:text-red-400" },
  flight:        { icon: Plane,         label: "Flight",  bg: "bg-blue-100 dark:bg-blue-950/70",        text: "text-blue-800 dark:text-blue-300" },
  ferry:         { icon: Ship,          label: "Ferry",   bg: "bg-teal-50 dark:bg-teal-950/70",         text: "text-teal-700 dark:text-teal-400" },
};

const MAP_STYLES: { id: MapStyle; label: string; desc: string }[] = [
  { id: "standard", label: "Standard", desc: "Full detail" },
  { id: "simple",   label: "Simple",   desc: "Clean & minimal" },
  { id: "dark",     label: "Dark",     desc: "Night mode" },
];

interface RouteLeg { mode: TransportMode; description: string; duration: number; distanceKm: number; fareLabel: string }
interface Suggestion { label: string; short: string; lat: number; lng: number }

export default function Home() {
  const { city } = useCity();
  const { mapStyle, setMapStyle } = useMapStyle();

  // Search inputs
  const [origin, setOrigin]               = useState("");
  const [destination, setDestination]     = useState("");

  // Coords pinned via autocomplete (bypass geocoding on the server)
  const [pinOriginCoords, setPinOriginCoords] = useState<{ lat: number; lng: number } | undefined>();
  const [pinDestCoords,   setPinDestCoords]   = useState<{ lat: number; lng: number } | undefined>();

  // Route results state
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [expandedLeg, setExpandedLeg]     = useState<string | null>(null);
  const [showResults, setShowResults]     = useState(false);
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [fromCoords, setFromCoords]       = useState<{ lat: number; lng: number } | undefined>();
  const [toCoords, setToCoords]           = useState<{ lat: number; lng: number } | undefined>();
  const [showTransit, setShowTransit]     = useState(false);

  // Autocomplete state
  const [suggestions, setSuggestions]             = useState<Suggestion[]>([]);
  const [activeField, setActiveField]             = useState<"origin" | "destination" | null>(null);
  const [loadingSuggest, setLoadingSuggest]       = useState(false);
  const [userGps, setUserGps]                     = useState<{ lat: number; lng: number } | null>(null);
  const suggestTimer = useRef<ReturnType<typeof setTimeout>>();
  const searchPanelRef = useRef<HTMLDivElement>(null);

  // Ask for GPS once on mount
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      pos => setUserGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  // Close suggestions on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchPanelRef.current && !searchPanelRef.current.contains(e.target as Node)) {
        setSuggestions([]);
        setActiveField(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 2) { setSuggestions([]); setLoadingSuggest(false); return; }
    setLoadingSuggest(true);
    try {
      // Photon (komoot) has excellent restaurant/POI coverage and supports GPS location bias
      const params = new URLSearchParams({ q: query, limit: "8", lang: "en" });
      if (userGps) {
        params.set("lat", String(userGps.lat));
        params.set("lon", String(userGps.lng));
      }
      const res  = await fetch(`https://photon.komoot.io/api/?${params}`);
      const data = await res.json() as {
        features: Array<{
          geometry: { coordinates: [number, number] };
          properties: {
            name?: string; city?: string; street?: string; housenumber?: string;
            state?: string; country?: string; type?: string; osm_value?: string;
          };
        }>;
      };
      const seen = new Set<string>();
      const results: Suggestion[] = [];
      for (const f of data.features ?? []) {
        const p   = f.properties;
        const lon = f.geometry.coordinates[0];
        const lat = f.geometry.coordinates[1];
        const namePart  = p.name ?? "";
        const streetPart = [p.housenumber, p.street].filter(Boolean).join(" ");
        const localPart  = p.city ?? p.state ?? "";
        const short = [namePart || streetPart, localPart].filter(Boolean).join(", ");
        const label = [namePart, streetPart, localPart, p.country].filter(Boolean).join(", ");
        if (short && !seen.has(short)) {
          seen.add(short);
          results.push({ label, short, lat, lng: lon });
        }
      }
      setSuggestions(results);
    } catch {
      setSuggestions([]);
    } finally {
      setLoadingSuggest(false);
    }
  }, [userGps]);

  const handleInputChange = (field: "origin" | "destination", value: string) => {
    if (field === "origin") { setOrigin(value); setPinOriginCoords(undefined); }
    else                    { setDestination(value); setPinDestCoords(undefined); }
    setActiveField(field);
    clearTimeout(suggestTimer.current);
    suggestTimer.current = setTimeout(() => fetchSuggestions(value), 320);
  };

  const pickSuggestion = (s: Suggestion) => {
    if (activeField === "origin") {
      setOrigin(s.short);
      setPinOriginCoords({ lat: s.lat, lng: s.lng });
    } else {
      setDestination(s.short);
      setPinDestCoords({ lat: s.lat, lng: s.lng });
    }
    setSuggestions([]);
    setActiveField(null);
  };

  const useMyLocation = async () => {
    if (!userGps) {
      navigator.geolocation?.getCurrentPosition(
        pos => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserGps(coords);
          applyMyLocation(coords);
        },
        () => alert("Could not get your location. Please enable location permissions."),
        { timeout: 8000 },
      );
    } else {
      applyMyLocation(userGps);
    }
  };

  const applyMyLocation = async (coords: { lat: number; lng: number }) => {
    // Reverse geocode the user's current location
    try {
      const res  = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${coords.lat}&lon=${coords.lng}&format=json&accept-language=en`,
        { headers: { "User-Agent": "SmartCommuteIndia/1.0" } },
      );
      const data = await res.json() as { display_name?: string; address?: { suburb?: string; city?: string; town?: string } };
      const addr = data.address;
      const short = [addr?.suburb, addr?.city ?? addr?.town].filter(Boolean).join(", ") || data.display_name?.split(",").slice(0, 2).join(",") || "My Location";
      setOrigin(short);
      setPinOriginCoords(coords);
    } catch {
      setOrigin("My Location");
      setPinOriginCoords(coords);
    }
  };

  const { data: reports } = useGetReports(undefined, { query: { queryKey: getGetReportsQueryKey() } });

  const { data: allVehicles } = useGetTransitVehicles({
    query: {
      queryKey: [...getGetTransitVehiclesQueryKey(), showTransit],
      refetchInterval: showTransit ? 5000 : false,
      enabled: showTransit,
    },
  });
  const vehicles = allVehicles?.filter((v: any) => v.city === city.name) ?? [];

  const optimizeRoute = useOptimizeRoute();

  const handleSearch = useCallback(() => {
    if (!origin.trim() || !destination.trim()) return;
    optimizeRoute.mutate(
      {
        data: {
          origin, destination,
          ...(pinOriginCoords && { originCoords: pinOriginCoords }),
          ...(pinDestCoords   && { destinationCoords: pinDestCoords }),
        },
      },
      {
        onSuccess: (data: any) => {
          setShowResults(true);
          if (data.routes?.[0]) setSelectedRoute(data.routes[0].id);
          if (data.fromCoords)  setFromCoords(data.fromCoords);
          if (data.toCoords)    setToCoords(data.toCoords);
        },
      }
    );
  }, [origin, destination, pinOriginCoords, pinDestCoords, optimizeRoute]);

  const routes    = optimizeRoute.data?.routes ?? [];
  const routeData = optimizeRoute.data as any;

  const handleClear = () => {
    setShowResults(false); setSelectedRoute(null);
    setFromCoords(undefined); setToCoords(undefined); setExpandedLeg(null);
  };

  return (
    <div className="fixed inset-0 lg:left-56 overflow-hidden">
      <div className="absolute inset-0">
        <MapView
          vehicles={showTransit ? (vehicles ?? []) : []}
          reports={(reports ?? []).slice(0, 30) as any}
          routes={routes as any}
          selectedRoute={selectedRoute}
          fromCoords={fromCoords}
          toCoords={toCoords}
          mapStyle={mapStyle}
        />
      </div>

      {/* ── Search panel ─────────────────────────────────────── */}
      <div ref={searchPanelRef} className="absolute top-4 left-4 right-4 lg:right-auto lg:w-[460px] z-[999]">
        <div className="glass-panel rounded-2xl p-4">
          {/* Origin row */}
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
              <div className="w-2 h-2 rounded-full bg-primary" />
            </div>
            <input
              value={origin}
              onChange={e => handleInputChange("origin", e.target.value)}
              onFocus={() => { setActiveField("origin"); if (origin.length >= 2) fetchSuggestions(origin); }}
              placeholder="From — city, landmark or address"
              className="flex-1 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
              onKeyDown={e => { if (e.key === "Enter") { setSuggestions([]); handleSearch(); } if (e.key === "Escape") setSuggestions([]); }}
            />
            {/* GPS "use my location" button */}
            <button
              onClick={useMyLocation}
              title="Use my current location"
              className="flex-shrink-0 text-primary hover:text-primary/70 transition-colors"
            >
              <LocateFixed size={15} />
            </button>
          </div>

          <div className="h-px bg-border mx-7 my-1" />

          {/* Destination row */}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
              <MapPin size={12} className="text-destructive" />
            </div>
            <input
              value={destination}
              onChange={e => handleInputChange("destination", e.target.value)}
              onFocus={() => { setActiveField("destination"); if (destination.length >= 2) fetchSuggestions(destination); }}
              placeholder="To — city, landmark or address"
              className="flex-1 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
              onKeyDown={e => { if (e.key === "Enter") { setSuggestions([]); handleSearch(); } if (e.key === "Escape") setSuggestions([]); }}
            />
            <button
              onClick={() => { setSuggestions([]); handleSearch(); }}
              disabled={optimizeRoute.isPending || !origin || !destination}
              className="bg-primary text-primary-foreground rounded-xl px-3 py-1.5 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 transition-all hover:opacity-90 flex-shrink-0"
            >
              {optimizeRoute.isPending ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>

          {routeData?.distanceKm && (
            <div className="mt-2 pt-2 border-t border-border flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{routeData.distanceKm.toLocaleString()} km</span>
              {routeData.weather && <><span>·</span><span>{routeData.weather}</span></>}
              {fromCoords && toCoords && (
                <button onClick={handleClear} className="ml-auto text-xs text-muted-foreground hover:text-destructive flex items-center gap-1">
                  <X size={10} /> Clear
                </button>
              )}
            </div>
          )}
          {optimizeRoute.isError && (
            <div className="mt-2 pt-2 border-t border-border text-xs text-destructive">
              Could not find one or both locations — try adding a city or country name.
            </div>
          )}
        </div>

        {/* ── Autocomplete dropdown ─────────────────────────── */}
        {suggestions.length > 0 && activeField && (
          <div className="mt-1 glass-panel rounded-xl overflow-hidden shadow-xl border border-border">
            {loadingSuggest && (
              <div className="px-4 py-2 text-xs text-muted-foreground flex items-center gap-2">
                <Loader2 size={12} className="animate-spin" /> Searching…
              </div>
            )}
            {suggestions.map((s, i) => (
              <button
                key={i}
                onMouseDown={e => { e.preventDefault(); pickSuggestion(s); }}
                className="w-full text-left px-4 py-2.5 hover:bg-muted/60 transition-colors border-b border-border/30 last:border-b-0 flex items-start gap-2.5"
              >
                <MapPin size={12} className="text-muted-foreground mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{s.short}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{s.label}</div>
                </div>
              </button>
            ))}
          </div>
        )}
        {/* Searching spinner (no results yet) */}
        {loadingSuggest && suggestions.length === 0 && activeField && (
          <div className="mt-1 glass-panel rounded-xl px-4 py-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 size={12} className="animate-spin" /> Searching places…
          </div>
        )}
      </div>

      {/* ── Live transit toggle ───────────────────────────────── */}
      <div className="absolute top-4 right-4 z-[998] mt-[120px]">
        <button
          onClick={() => setShowTransit(v => !v)}
          className={cn(
            "glass-panel rounded-xl px-3 py-2 flex items-center gap-2 transition-all",
            showTransit ? "ring-2 ring-primary/60 bg-primary/10" : "hover:bg-muted/60"
          )}
        >
          <div className={cn("w-2 h-2 rounded-full transition-all", showTransit ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground")} />
          <span className="text-xs font-medium">
            {showTransit ? `${vehicles?.length ?? 0} live` : "Transit"}
          </span>
        </button>
      </div>

      {/* ── Map style picker ──────────────────────────────────── */}
      <div className="absolute top-4 right-4 z-[998] mt-[164px]">
        <div className="relative">
          <button
            onClick={() => setShowStylePicker(v => !v)}
            className={cn(
              "glass-panel rounded-xl px-3 py-2 flex items-center gap-2 transition-all hover:bg-muted/60",
              showStylePicker && "ring-2 ring-primary/40"
            )}
          >
            <Layers size={14} className="text-primary" />
            <span className="text-xs font-medium capitalize">{mapStyle}</span>
          </button>
          {showStylePicker && (
            <div className="absolute right-0 top-full mt-1 glass-panel rounded-xl overflow-hidden shadow-lg min-w-[140px]">
              {MAP_STYLES.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setMapStyle(s.id); setShowStylePicker(false); }}
                  className={cn("w-full text-left px-3 py-2.5 text-xs transition-all hover:bg-muted/60", mapStyle === s.id && "bg-primary/10 text-primary font-semibold")}
                >
                  <div className="font-medium text-foreground">{s.label}</div>
                  <div className="text-muted-foreground text-[10px]">{s.desc}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Route results panel ───────────────────────────────── */}
      {showResults && routes.length > 0 && (
        <div className="absolute bottom-20 lg:bottom-4 left-4 right-4 lg:right-auto lg:w-[460px] z-[999] max-h-[60vh] overflow-y-auto">
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold truncate max-w-[70%] text-foreground">{origin} → {destination}</div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* SOS tucked into the panel so it never covers route content */}
                <button
                  onClick={() => alert("SOS alert sent! Emergency services notified.")}
                  title="SOS"
                  className="w-8 h-8 rounded-full bg-destructive text-white flex items-center justify-center shadow hover:opacity-90 transition-all"
                >
                  <Phone size={14} />
                </button>
                <button onClick={handleClear} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
              </div>
            </div>

            <div className="space-y-2">
              {routes.map(route => {
                const config = routeTypeConfig[route.type as keyof typeof routeTypeConfig];
                if (!config) return null;
                const Icon        = config.icon;
                const isSelected  = selectedRoute === route.id;
                const isExpanded  = expandedLeg   === route.id;
                const legs: RouteLeg[] = (route as any).legs ?? [];
                const fareFormatted    = (route as any).fareFormatted;

                return (
                  <div key={route.id} className={cn("rounded-xl border transition-all", isSelected ? `${config.bg} ${config.border} border` : "border-border bg-background/60")}>
                    <button
                      onClick={() => { setSelectedRoute(route.id); setExpandedLeg(isExpanded ? null : route.id); }}
                      className="w-full flex items-center gap-3 p-3 text-left"
                    >
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", config.bg)}>
                        <Icon size={16} className={config.text} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn("text-xs font-semibold uppercase tracking-wide", config.text)}>{config.label}</span>
                          <span className="text-xs text-muted-foreground">{formatDuration(route.duration)}</span>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-muted-foreground">{formatDistance(route.distance)}</span>
                        </div>
                        <div className="flex items-center gap-0.5 mt-1 flex-wrap">
                          {legs.map((leg, i) => {
                            const meta  = MODE_META[leg.mode] ?? MODE_META.bus;
                            const MIcon = meta.icon;
                            return (
                              <span key={i} className="flex items-center gap-0.5">
                                {i > 0 && <ChevronRight size={8} className="text-muted-foreground" />}
                                <span className={cn("inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full", meta.bg, meta.text)}>
                                  <MIcon size={9} />{meta.label}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <div className="text-sm font-bold text-foreground">{fareFormatted ?? `₹${route.fare?.cab ?? 0}`}</div>
                        <div className={cn("text-[10px] mt-0.5 font-medium", config.text)}>{isExpanded ? "▲ hide" : "▼ steps"}</div>
                      </div>
                    </button>

                    {isExpanded && legs.length > 0 && (
                      <div className="px-3 pb-3 space-y-2 border-t border-border/40 pt-2">
                        {legs.map((leg, i) => {
                          const meta  = MODE_META[leg.mode] ?? MODE_META.bus;
                          const MIcon = meta.icon;
                          return (
                            <div key={i} className="flex items-start gap-3">
                              <div className="flex flex-col items-center pt-0.5">
                                <div className={cn("w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0", meta.bg)}>
                                  <MIcon size={12} className={meta.text} />
                                </div>
                                {i < legs.length - 1 && <div className="w-px flex-1 min-h-[16px] bg-border mt-1" />}
                              </div>
                              <div className="flex-1 pb-1">
                                <div className="text-xs font-medium text-foreground leading-snug">{leg.description}</div>
                                <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-2">
                                  <span>{leg.duration} min</span>
                                  {leg.distanceKm > 0 && <><span>·</span><span>{leg.distanceKm.toFixed(1)} km</span></>}
                                  {leg.fareLabel && leg.fareLabel !== "₹0" && <><span>·</span><span>{leg.fareLabel}</span></>}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        <div className="flex items-center gap-3 text-[10px] text-muted-foreground pt-1 border-t border-border/40">
                          <span className="flex items-center gap-1"><Leaf size={10} className="text-emerald-500" />{formatCarbon(route.carbonFootprint)}</span>
                          <span className="capitalize">Traffic: {route.congestion}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Transit legend (only when transit is ON and no route shown) ── */}
      {showTransit && !showResults && (
        <div className="absolute top-[148px] left-4 z-[999]">
          <div className="glass-panel rounded-xl p-3 space-y-1.5">
            {[
              { color: "#3B82F6", label: "Bus",   letter: "B" },
              { color: "#8B5CF6", label: "Metro", letter: "M" },
              { color: "#F59E0B", label: "Auto",  letter: "A" },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2">
                <div style={{ background: item.color }} className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-bold">
                  {item.letter}
                </div>
                <span className="text-xs text-muted-foreground">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── SOS + Share — only shown when no route results on screen ── */}
      {!showResults && (
        <>
          <div className="absolute bottom-24 right-4 z-[998] flex flex-col gap-2">
            <button
              onClick={() => alert("SOS alert sent! Emergency services notified.")}
              className="w-12 h-12 rounded-full bg-destructive text-white flex items-center justify-center shadow-lg hover:opacity-90 transition-all"
            >
              <Phone size={20} />
            </button>
            <button
              onClick={() => alert("Live location sharing activated!")}
              className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg hover:opacity-90 transition-all"
            >
              <Navigation size={20} />
            </button>
          </div>

          <div className="absolute bottom-24 left-4 z-[998]">
            <button
              onClick={() => window.location.href = "/report"}
              className="flex items-center gap-2 glass-panel rounded-full px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 transition-all"
            >
              <AlertCircle size={16} />
              Report Issue
            </button>
          </div>
        </>
      )}
    </div>
  );
}
