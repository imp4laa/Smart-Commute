import { useState } from "react";
import {
  useGetCarpoolListings,
  getGetCarpoolListingsQueryKey,
  useCreateCarpoolListing,
  useFindCarpoolMatches,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Users, MapPin, Clock, DollarSign, CheckCircle, Search, Plus, Loader2, X, ChevronDown } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useCity, CITIES } from "@/contexts";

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

export default function Carpool() {
  const queryClient = useQueryClient();
  const { city } = useCity();
  const [showForm, setShowForm] = useState(false);
  const [matchOrigin, setMatchOrigin] = useState("");
  const [matchDest, setMatchDest] = useState("");
  const [matchResults, setMatchResults] = useState<any[] | null>(null);

  const [form, setForm] = useState({
    driverName: "",
    origin: "",
    destination: "",
    departureTime: "",
    seatsAvailable: 3,
    pricePerSeat: 50,
    gender: "any" as "any" | "female_only",
    contact: "",
  });

  const { data: listings, isLoading } = useGetCarpoolListings(undefined, {
    query: { queryKey: getGetCarpoolListingsQueryKey() },
  });

  const createListing = useCreateCarpoolListing();
  const findMatches   = useFindCarpoolMatches();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    // Use selected city's lat/lng as base for this listing
    const jitter = () => (Math.random() - 0.5) * 0.12;
    createListing.mutate(
      {
        data: {
          ...form,
          departureTime: new Date(form.departureTime).toISOString() as any,
          originCoords:      { lat: city.lat + jitter(), lng: city.lng + jitter() },
          destinationCoords: { lat: city.lat + jitter(), lng: city.lng + jitter() },
        },
      },
      {
        onSuccess: () => {
          setShowForm(false);
          queryClient.invalidateQueries({ queryKey: getGetCarpoolListingsQueryKey() });
        },
      }
    );
  };

  const handleFindMatches = () => {
    if (!matchOrigin || !matchDest) return;
    findMatches.mutate(
      { data: { origin: matchOrigin, destination: matchDest, departureTime: new Date().toISOString() as any } },
      { onSuccess: (data) => setMatchResults(data) }
    );
  };

  const displayListings = matchResults ?? listings ?? [];

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      {/* Header */}
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-foreground">Carpool</h1>
            <p className="text-sm text-muted-foreground">Share rides in {city.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <CityPicker />
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap"
            >
              <Plus size={16} />
              Offer Ride
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* Match finder */}
        <div className="bg-card rounded-2xl border border-border p-4">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
            <Search size={16} className="text-primary" />
            Find Carpool Match in {city.name}
          </h2>
          <div className="space-y-2">
            <input
              value={matchOrigin}
              onChange={e => setMatchOrigin(e.target.value)}
              placeholder={`From (e.g. ${city.zones[0].area})`}
              className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-foreground placeholder:text-muted-foreground"
            />
            <input
              value={matchDest}
              onChange={e => setMatchDest(e.target.value)}
              placeholder={`To (e.g. ${city.zones[2].area})`}
              className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-foreground placeholder:text-muted-foreground"
            />
            <button
              onClick={handleFindMatches}
              disabled={!matchOrigin || !matchDest || findMatches.isPending}
              className="w-full bg-accent text-accent-foreground rounded-xl py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {findMatches.isPending ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              Find Matches
            </button>
          </div>
          {matchResults !== null && (
            <div className="mt-2 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{matchResults.length} matches found</p>
              <button onClick={() => setMatchResults(null)} className="text-xs text-primary">Show all</button>
            </div>
          )}
        </div>

        {/* Listings */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {matchResults !== null
              ? `${matchResults.length} Matches`
              : `${listings?.length ?? 0} Available Rides`}
          </h2>

          {isLoading && !matchResults ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-card rounded-2xl border border-border h-28 animate-pulse" />
            ))
          ) : displayListings.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-8 text-center">
              <Users size={32} className="text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No carpool listings yet.</p>
              <button onClick={() => setShowForm(true)} className="text-sm text-primary mt-1 font-medium">
                Be the first to offer a ride
              </button>
            </div>
          ) : (
            displayListings.map((listing: any) => (
              <div key={listing.id} className="bg-card rounded-2xl border border-border p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="font-semibold text-sm text-foreground">{listing.driverName}</div>
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-full",
                    listing.gender === "female_only" ? "bg-pink-100 text-pink-600 dark:bg-pink-900/30" : "bg-muted text-muted-foreground"
                  )}>
                    {listing.gender === "female_only" ? "Women only" : "All genders"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm mb-1">
                  <MapPin size={13} className="text-primary flex-shrink-0" />
                  <span className="text-muted-foreground truncate">{listing.origin}</span>
                  <span className="text-muted-foreground">→</span>
                  <span className="text-foreground truncate">{listing.destination}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Clock size={11} />
                    {new Date(listing.departureTime).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <div className="flex items-center gap-1">
                    <Users size={11} />
                    {listing.seatsAvailable} seats
                  </div>
                  <div className="flex items-center gap-1">
                    <DollarSign size={11} />
                    {formatCurrency(listing.pricePerSeat)}/seat
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <a
                    href={`tel:${listing.contact}`}
                    className="flex-1 text-center bg-primary/10 text-primary rounded-xl py-2 text-sm font-medium hover:bg-primary/20 transition-all"
                  >
                    Contact
                  </a>
                  <div className="text-xs text-muted-foreground flex items-center px-2">{listing.contact}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create form modal */}
      {showForm && (
        <div className="fixed inset-0 z-[2000] flex items-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowForm(false)} />
          <div className="relative w-full glass-panel rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">Offer a Ride in {city.name}</h2>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground"><X size={20} /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              {[
                { key: "driverName",   placeholder: "Your name",                    type: "text" },
                { key: "origin",       placeholder: `Pickup (e.g. ${city.zones[0].area})`, type: "text" },
                { key: "destination",  placeholder: `Drop (e.g. ${city.zones[2].area})`,   type: "text" },
                { key: "contact",      placeholder: "Phone or WhatsApp number",      type: "tel" },
              ].map(field => (
                <input
                  key={field.key}
                  required
                  type={field.type}
                  value={(form as any)[field.key]}
                  onChange={e => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                  placeholder={field.placeholder}
                  className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/20"
                />
              ))}
              <input
                required type="datetime-local"
                value={form.departureTime}
                onChange={e => setForm(f => ({ ...f, departureTime: e.target.value }))}
                className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none text-foreground"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Seats available</label>
                  <input type="number" min={1} max={6} value={form.seatsAvailable}
                    onChange={e => setForm(f => ({ ...f, seatsAvailable: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Price/seat (₹)</label>
                  <input type="number" min={0} value={form.pricePerSeat}
                    onChange={e => setForm(f => ({ ...f, pricePerSeat: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none text-foreground"
                  />
                </div>
              </div>
              <select value={form.gender}
                onChange={e => setForm(f => ({ ...f, gender: e.target.value as any }))}
                className="w-full rounded-xl border border-input bg-muted/30 px-3 py-2.5 text-sm outline-none text-foreground"
              >
                <option value="any">All genders welcome</option>
                <option value="female_only">Women only</option>
              </select>
              <button type="submit" disabled={createListing.isPending}
                className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {createListing.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                Post Ride
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
