import { useState, useCallback } from "react";
import { MapView } from "@/components/MapView";
import {
  useGetReports,
  getGetReportsQueryKey,
  useGetTransitVehicles,
  getGetTransitVehiclesQueryKey,
  useOptimizeRoute,
} from "@workspace/api-client-react";
import { Search, Navigation, Zap, Leaf, DollarSign, AlertCircle, Phone, MapPin, Loader2, X, ChevronRight } from "lucide-react";
import { formatDuration, formatDistance, formatCurrency, formatCarbon, cn } from "@/lib/utils";

const routeTypeConfig = {
  fastest: { icon: Zap, label: "Fastest", color: "#3B82F6", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  cheapest: { icon: DollarSign, label: "Cheapest", color: "#F59E0B", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
  eco_friendly: { icon: Leaf, label: "Eco", color: "#10B981", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
};

export default function Home() {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);

  const { data: reports } = useGetReports(undefined, {
    query: { queryKey: getGetReportsQueryKey() },
  });

  const { data: vehicles } = useGetTransitVehicles({
    query: {
      queryKey: getGetTransitVehiclesQueryKey(),
      refetchInterval: 5000,
    },
  });

  const optimizeRoute = useOptimizeRoute();

  const handleSearch = useCallback(() => {
    if (!origin.trim() || !destination.trim()) return;
    optimizeRoute.mutate(
      { data: { origin, destination } },
      {
        onSuccess: (data) => {
          setShowResults(true);
          if (data.routes?.[0]) setSelectedRoute(data.routes[0].id);
        },
      }
    );
  }, [origin, destination, optimizeRoute]);

  const routes = optimizeRoute.data?.routes ?? [];
  const selectedRouteData = routes.find(r => r.id === selectedRoute);

  return (
    <div className="relative w-full h-screen overflow-hidden">
      {/* Map */}
      <div className="absolute inset-0">
        <MapView
          vehicles={vehicles ?? []}
          reports={(reports ?? []).slice(0, 30) as any}
          routes={routes as any}
          selectedRoute={selectedRoute}
        />
      </div>

      {/* Top search panel */}
      <div className="absolute top-4 left-4 right-4 z-[999]">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
              <div className="w-2 h-2 rounded-full bg-primary" />
            </div>
            <input
              value={origin}
              onChange={e => setOrigin(e.target.value)}
              placeholder="From — Origin location"
              className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
          </div>
          <div className="h-px bg-border mx-7 my-1" />
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
              <MapPin size={12} className="text-destructive" />
            </div>
            <input
              value={destination}
              onChange={e => setDestination(e.target.value)}
              placeholder="To — Destination"
              className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
            <button
              onClick={handleSearch}
              disabled={optimizeRoute.isPending || !origin || !destination}
              className="bg-primary text-primary-foreground rounded-xl px-3 py-1.5 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 transition-all hover:opacity-90"
            >
              {optimizeRoute.isPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Search size={14} />
              )}
              <span className="hidden sm:inline">Search</span>
            </button>
          </div>

          {/* Weather info */}
          {optimizeRoute.data?.weather && (
            <div className="mt-2 pt-2 border-t border-border flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Weather:</span>
              <span className="font-medium text-foreground">{optimizeRoute.data.weather}</span>
            </div>
          )}
        </div>
      </div>

      {/* Transit vehicle count badge */}
      <div className="absolute top-4 right-4 z-[998] mt-24">
        <div className="glass-panel rounded-xl px-3 py-2 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-medium">{vehicles?.length ?? 0} live vehicles</span>
        </div>
      </div>

      {/* Route results */}
      {showResults && routes.length > 0 && (
        <div className="absolute bottom-20 left-4 right-4 z-[999]">
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold">{origin} to {destination}</div>
              <button onClick={() => setShowResults(false)} className="text-muted-foreground hover:text-foreground">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2">
              {routes.map(route => {
                const config = routeTypeConfig[route.type as keyof typeof routeTypeConfig];
                if (!config) return null;
                const Icon = config.icon;
                const isSelected = selectedRoute === route.id;
                return (
                  <button
                    key={route.id}
                    onClick={() => setSelectedRoute(route.id)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left",
                      isSelected ? `${config.bg} ${config.border} border` : "border-transparent hover:bg-muted/50"
                    )}
                  >
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", config.bg)}>
                      <Icon size={16} style={{ color: config.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn("text-xs font-semibold uppercase tracking-wide", config.text)}>{config.label}</span>
                        <span className="text-xs text-muted-foreground">{formatDuration(route.duration)}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{formatDistance(route.distance)}</span>
                      </div>
                      <div className="text-xs text-muted-foreground truncate mt-0.5">{route.description}</div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-xs font-semibold">{formatCurrency(route.fare.cab ?? 0)}</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(route.fare.public ?? 0)} bus</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Carbon info */}
            {selectedRouteData && (
              <div className="mt-3 pt-3 border-t border-border flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Leaf size={12} className="text-emerald-500" />
                  {formatCarbon(selectedRouteData.carbonFootprint)}
                </span>
                <span className="capitalize">Traffic: {selectedRouteData.congestion}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SOS + Share buttons */}
      <div className="absolute bottom-24 right-4 z-[999] flex flex-col gap-2">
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

      {/* Report issues floating button */}
      <div className="absolute bottom-24 left-4 z-[999]">
        <button
          onClick={() => window.location.href = "/report"}
          className="flex items-center gap-2 glass-panel rounded-full px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 transition-all"
        >
          <AlertCircle size={16} />
          Report Issue
        </button>
      </div>

      {/* Legend */}
      <div className="absolute top-32 left-4 z-[999]">
        <div className="glass-panel rounded-xl p-3 space-y-1.5">
          {[
            { color: "#3B82F6", label: "Fastest", letter: "B" },
            { color: "#8B5CF6", label: "Metro", letter: "M" },
            { color: "#F59E0B", label: "Auto", letter: "A" },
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
    </div>
  );
}
