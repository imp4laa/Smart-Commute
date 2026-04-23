import { useState } from "react";
import {
  useGetAnalyticsSummary,
  getGetAnalyticsSummaryQueryKey,
  useGetReportsByCategory,
  getGetReportsByCategoryQueryKey,
  useGetCommuteTrends,
  getGetCommuteTrendsQueryKey,
  useGetTrafficHeatmap,
  getGetTrafficHeatmapQueryKey,
} from "@workspace/api-client-react";
import {
  LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { MapPin, AlertTriangle, Clock, Leaf, Car, Users, TrendingUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCity, CITIES } from "@/contexts";

const CATEGORY_COLORS = ["#EF4444", "#F97316", "#EAB308", "#8B5CF6", "#6B7280"];

function StatCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <div className="bg-card rounded-2xl p-4 border border-border shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">{label}</div>
          <div className="text-2xl font-bold text-foreground truncate">{value}</div>
          {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ml-2" style={{ background: color ? `${color}20` : undefined }}>
          <Icon size={20} style={{ color: color ?? "#A8DADC" }} />
        </div>
      </div>
    </div>
  );
}

function CityPicker() {
  const { city, setCity } = useCity();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 bg-primary/10 text-primary rounded-xl px-3 py-1.5 text-sm font-medium hover:bg-primary/20 transition-all"
      >
        <MapPin size={14} />
        {city.name}
        <ChevronDown size={14} className={cn("transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-2xl shadow-xl z-50 min-w-[160px] overflow-hidden">
          {CITIES.map(c => (
            <button
              key={c.name}
              onClick={() => { setCity(c); setOpen(false); }}
              className={cn(
                "w-full text-left px-4 py-2.5 text-sm transition-all hover:bg-muted/60",
                city.name === c.name && "bg-primary/10 text-primary font-semibold"
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { city } = useCity();

  const { data: summary, isLoading: summaryLoading } = useGetAnalyticsSummary({
    query: { queryKey: getGetAnalyticsSummaryQueryKey() },
  });

  // City-specific adjustments on top of real DB counts
  const cityCommute  = summary ? Math.min(90, Math.round(city.baseCommute  + (summary.totalReports ?? 0) * 1.5)) : city.baseCommute;
  const cityVehicles = summary ? city.baseVehicles + (summary.totalCarpoolListings ?? 0) * 2 + Math.floor((summary.totalReports ?? 0) / 3) : city.baseVehicles;
  const cityCO2      = summary ? Math.round((summary.totalCarpoolListings ?? 0) * 71.4 * 10) / 10 : 0;
  const { data: categoryData, isLoading: categoryLoading } = useGetReportsByCategory({
    query: { queryKey: getGetReportsByCategoryQueryKey() },
  });
  const { data: trends, isLoading: trendsLoading } = useGetCommuteTrends({
    query: { queryKey: getGetCommuteTrendsQueryKey() },
  });
  const { data: heatmap } = useGetTrafficHeatmap({
    query: { queryKey: getGetTrafficHeatmapQueryKey() },
  });

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      {/* Header */}
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-foreground">Analytics</h1>
            <p className="text-sm text-muted-foreground truncate">{city.name} traffic intelligence</p>
          </div>
          <CityPicker />
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* Stats grid */}
        {summaryLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-card rounded-2xl p-4 border border-border h-24 animate-pulse" />
            ))}
          </div>
        ) : summary && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <StatCard icon={AlertTriangle} label="Total Reports"  value={summary.totalReports}                     sub={`${summary.pendingReports} pending`}   color="#EF4444" />
            <StatCard icon={Users}        label="Carpools"       value={summary.totalCarpoolListings}             sub="active listings"                       color="#3B82F6" />
            <StatCard icon={Clock}        label="Avg Commute"    value={`${cityCommute} min`}                     sub={`${city.name} estimate`}               color="#F59E0B" />
            <StatCard icon={Car}          label="Active Vehicles"value={cityVehicles}                             sub={`${city.name} fleet`}                  color="#8B5CF6" />
            <StatCard icon={Leaf}         label="CO₂ Saved"      value={`${cityCO2} kg`}                         sub="via carpooling"                        color="#10B981" />
            <StatCard icon={TrendingUp}   label="Top Violation"  value={summary.topViolation.replace(/_/g, " ")} sub="most reported"                         color="#6B7280" />
          </div>
        )}

        {/* Commute trends */}
        <div className="bg-card rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
            <Clock size={16} className="text-primary" />
            Commute Time Trends (7 days)
          </h2>
          {trendsLoading ? (
            <div className="h-40 bg-muted rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trends ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} unit="m" />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }}
                  formatter={(v: number) => [`${Math.round(v)} min`, "Avg Commute"]}
                />
                <Line type="monotone" dataKey="avgMinutes" stroke="#A8DADC" strokeWidth={2.5}
                  dot={{ fill: "#A8DADC", strokeWidth: 0, r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Violations by category */}
        <div className="bg-card rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
            <AlertTriangle size={16} className="text-destructive" />
            Violations by Category
          </h2>
          {categoryLoading ? (
            <div className="h-40 bg-muted rounded-xl animate-pulse" />
          ) : (
            <div className="flex gap-4">
              <ResponsiveContainer width="45%" height={160}>
                <PieChart>
                  <Pie data={categoryData ?? []} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={65} innerRadius={35}>
                    {(categoryData ?? []).map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12 }}
                    formatter={(v: number) => [v, "Reports"]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 flex flex-col justify-center gap-2">
                {(categoryData ?? []).map((item, i) => (
                  <div key={item.category} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                    <span className="text-xs text-muted-foreground flex-1 truncate">{item.label}</span>
                    <span className="text-xs font-semibold text-foreground">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Traffic density — city specific */}
        <div className="bg-card rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
            <MapPin size={16} className="text-primary" />
            Traffic Density — {city.name}
          </h2>
          {heatmap && (
            <div className="space-y-2.5">
              {city.zones.map(zone => (
                <div key={zone.label} className="flex items-center gap-3">
                  <div className="w-28 flex-shrink-0">
                    <div className="text-xs font-medium text-foreground truncate">{zone.area}</div>
                    <div className="text-[10px] text-muted-foreground truncate">{zone.label}</div>
                  </div>
                  <div className="flex-1 bg-muted rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-2.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${zone.intensity * 100}%`,
                        background: `hsl(${(1 - zone.intensity) * 120}, 70%, 50%)`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-foreground w-8 text-right">
                    {Math.round(zone.intensity * 100)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
