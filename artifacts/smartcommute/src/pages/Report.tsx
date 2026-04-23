import { useState } from "react";
import {
  useGetReports,
  getGetReportsQueryKey,
  useCreateReport,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, MapPin, Camera, CheckCircle, Loader2, ThumbsUp } from "lucide-react";
import { cn, getCategoryLabel, getCategoryColor, getStatusColor } from "@/lib/utils";
import { useCity } from "@/contexts";

const CATEGORIES = [
  { value: "overspeeding", label: "Overspeeding",      desc: "Vehicle exceeding speed limit" },
  { value: "wrong_side",   label: "Wrong Side Driving", desc: "Driving against traffic flow" },
  { value: "no_helmet",    label: "No Helmet",          desc: "Two-wheeler rider without helmet" },
  { value: "no_seatbelt",  label: "No Seatbelt",        desc: "Driver/passenger without seatbelt" },
  { value: "other",        label: "Other Violation",    desc: "Other traffic violations" },
];

export default function Report() {
  const queryClient = useQueryClient();
  const { city } = useCity();
  const [selectedCategory, setSelectedCategory] = useState("");
  const [description, setDescription]   = useState("");
  const [address, setAddress]           = useState("");
  const [imageUrl, setImageUrl]         = useState("");
  const [submitted, setSubmitted]       = useState(false);
  const [filterCategory, setFilterCategory] = useState("");

  const { data: reports, isLoading } = useGetReports(
    filterCategory ? { category: filterCategory as any } : undefined,
    { query: { queryKey: getGetReportsQueryKey(filterCategory ? { category: filterCategory as any } : undefined) } }
  );

  const createReport = useCreateReport();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !description || !address) return;
    const jitter = () => (Math.random() - 0.5) * 0.05;
    createReport.mutate(
      {
        data: {
          category: selectedCategory as any,
          description,
          address,
          imageUrl: imageUrl || undefined,
          location: { lat: city.lat + jitter(), lng: city.lng + jitter() },
        },
      },
      {
        onSuccess: () => {
          setSubmitted(true);
          setSelectedCategory(""); setDescription(""); setAddress(""); setImageUrl("");
          queryClient.invalidateQueries({ queryKey: getGetReportsQueryKey() });
          setTimeout(() => setSubmitted(false), 3000);
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      {/* Header */}
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <h1 className="text-xl font-bold text-foreground">Report Violation</h1>
          <p className="text-sm text-muted-foreground">Help keep {city.name} roads safer</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* Success banner */}
        {submitted && (
          <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4">
            <CheckCircle size={20} className="text-emerald-500 flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Report submitted!</div>
              <div className="text-xs text-emerald-600/80 dark:text-emerald-400/80">Thank you for helping make roads safer. +10 points earned.</div>
            </div>
          </div>
        )}

        {/* Report form */}
        <div className="bg-card rounded-2xl border border-border p-4">
          <h2 className="text-sm font-semibold mb-3 text-foreground">New Report</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Category selector */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Violation Type</label>
              <div className="grid grid-cols-1 gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    type="button"
                    key={cat.value}
                    onClick={() => setSelectedCategory(cat.value)}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                      selectedCategory === cat.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-muted/40"
                    )}
                  >
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: getCategoryColor(cat.value) }} />
                    <div>
                      <div className="text-sm font-medium text-foreground">{cat.label}</div>
                      <div className="text-xs text-muted-foreground">{cat.desc}</div>
                    </div>
                    {selectedCategory === cat.value && (
                      <CheckCircle size={16} className="text-primary ml-auto flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Description</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Briefly describe what happened..."
                rows={3}
                className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground resize-none outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            {/* Location */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Location</label>
              <div className="relative">
                <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder={`Enter location in ${city.name}...`}
                  className="w-full rounded-xl border border-input bg-muted/30 pl-8 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
            </div>

            {/* Image URL */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Image URL (optional)</label>
              <div className="relative">
                <Camera size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder="Paste image URL..."
                  className="w-full rounded-xl border border-input bg-muted/30 pl-8 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedCategory || !description || !address || createReport.isPending}
              className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2 transition-all hover:opacity-90"
            >
              {createReport.isPending ? <Loader2 size={16} className="animate-spin" /> : <AlertTriangle size={16} />}
              Submit Report
            </button>
          </form>
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setFilterCategory("")}
            className={cn(
              "flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
              !filterCategory ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"
            )}
          >
            All
          </button>
          {CATEGORIES.map(cat => (
            <button
              key={cat.value}
              onClick={() => setFilterCategory(cat.value)}
              className={cn(
                "flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                filterCategory === cat.value ? "text-white" : "bg-card border border-border text-muted-foreground"
              )}
              style={filterCategory === cat.value ? { background: getCategoryColor(cat.value) } : {}}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Reports list */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">{reports?.length ?? 0} Reports</h2>

          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-card rounded-2xl border border-border p-4 h-24 animate-pulse" />
            ))
          ) : reports?.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-8 text-center">
              <AlertTriangle size={32} className="text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No reports yet. Be the first to report!</p>
            </div>
          ) : (
            reports?.map(report => (
              <div key={report.id} className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-start gap-3">
                  <div className="w-3 h-3 rounded-full flex-shrink-0 mt-1" style={{ background: getCategoryColor(report.category) }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">{getCategoryLabel(report.category)}</span>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{ background: `${getStatusColor(report.status)}20`, color: getStatusColor(report.status) }}
                      >
                        {report.status}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 truncate">{report.description}</p>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin size={11} />
                        {report.address}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <ThumbsUp size={11} />
                        {report.upvotes}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {new Date(report.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
