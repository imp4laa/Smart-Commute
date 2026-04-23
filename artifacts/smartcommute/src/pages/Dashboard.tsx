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
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { MapPin, AlertTriangle, Clock, Leaf, Car, Users, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS = ["#EF4444", "#F97316", "#EAB308", "#8B5CF6", "#6B7280"];

function StatCard({ icon: Icon, label, value, sub, color }: { icon: any; label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="bg-white rounded-2xl p-4 border border-border shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">{label}</div>
          <div className="text-2xl font-bold text-foreground">{value}</div>
          {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: color ? `${color}20` : undefined }}>
          <Icon size={20} style={{ color: color ?? "#A8DADC" }} />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetAnalyticsSummary({
    query: { queryKey: getGetAnalyticsSummaryQueryKey() },
  });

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
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="bg-white border-b border-border sticky top-0 z-10">
        <div className="px-4 py-4">
          <h1 className="text-xl font-bold text-foreground">Analytics</h1>
          <p className="text-sm text-muted-foreground">Mumbai traffic intelligence dashboard</p>
        </div>
      </div>

      <div className="px-4 py-4 space-y-4">
        {/* Stats grid */}
        {summaryLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-4 border border-border h-24 animate-pulse bg-muted" />
            ))}
          </div>
        ) : summary && (
          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={AlertTriangle} label="Total Reports" value={summary.totalReports} sub={`${summary.pendingReports} pending`} color="#EF4444" />
            <StatCard icon={Users} label="Carpools" value={summary.totalCarpoolListings} sub="active listings" color="#3B82F6" />
            <StatCard icon={Clock} label="Avg Commute" value={`${summary.avgCommuteTime} min`} sub="today's average" color="#F59E0B" />
            <StatCard icon={Car} label="Active Vehicles" value={summary.activeVehicles} sub="live on map" color="#8B5CF6" />
            <StatCard icon={Leaf} label="CO2 Saved" value={`${summary.carbonSaved} kg`} sub="via carpooling" color="#10B981" />
            <StatCard icon={TrendingUp} label="Top Violation" value={summary.topViolation.replace("_", " ")} sub="most reported" color="#6B7280" />
          </div>
        )}

        {/* Commute trends */}
        <div className="bg-white rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Clock size={16} className="text-primary" />
            Commute Time Trends (7 days)
          </h2>
          {trendsLoading ? (
            <div className="h-40 bg-muted rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trends ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="m" />
                <Tooltip formatter={(v: number) => [`${Math.round(v)} min`, "Avg Commute"]} />
                <Line
                  type="monotone"
                  dataKey="avgMinutes"
                  stroke="#A8DADC"
                  strokeWidth={2.5}
                  dot={{ fill: "#A8DADC", strokeWidth: 0, r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Reports by category */}
        <div className="bg-white rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle size={16} className="text-destructive" />
            Violations by Category
          </h2>
          {categoryLoading ? (
            <div className="h-40 bg-muted rounded-xl animate-pulse" />
          ) : (
            <div className="flex gap-4">
              <ResponsiveContainer width="50%" height={160}>
                <PieChart>
                  <Pie
                    data={categoryData ?? []}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={65}
                    innerRadius={35}
                  >
                    {(categoryData ?? []).map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [v, "Reports"]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 flex flex-col justify-center gap-1.5">
                {(categoryData ?? []).map((item, i) => (
                  <div key={item.category} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                    <span className="text-xs text-muted-foreground flex-1 truncate">{item.label}</span>
                    <span className="text-xs font-semibold">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Traffic heatmap intensity bar */}
        <div className="bg-white rounded-2xl p-4 border border-border">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <MapPin size={16} className="text-primary" />
            Traffic Density Zones
          </h2>
          {heatmap && (
            <div className="space-y-2">
              {[
                { label: "Mumbai CST / Dadar", intensity: 0.95, area: "South Mumbai" },
                { label: "Bandra / Kurla Complex", intensity: 0.85, area: "Central" },
                { label: "Andheri / JVLR", intensity: 0.70, area: "West Suburbs" },
                { label: "Thane / Mulund", intensity: 0.55, area: "North" },
                { label: "Borivali / Dahisar", intensity: 0.45, area: "Far North" },
              ].map(zone => (
                <div key={zone.label} className="flex items-center gap-3">
                  <div className="w-24 text-xs text-muted-foreground truncate">{zone.area}</div>
                  <div className="flex-1 bg-muted rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{
                        width: `${zone.intensity * 100}%`,
                        background: `hsl(${(1 - zone.intensity) * 120}, 70%, 50%)`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-medium w-8 text-right">{Math.round(zone.intensity * 100)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
