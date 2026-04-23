import { useState } from "react";
import { useRegisterUser, useLoginUser } from "@workspace/api-client-react";
import { User, Mail, Lock, Star, Award, LogOut, Loader2, Eye, EyeOff, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface StoredUser { id: string; name: string; email: string; points: number; createdAt: string }

const ACHIEVEMENTS = [
  { points: 10,  label: "First Reporter",   desc: "Submitted your first violation report" },
  { points: 50,  label: "Road Guardian",    desc: "Reported 5 violations" },
  { points: 100, label: "Safety Champion",  desc: "Reported 10 violations" },
  { points: 200, label: "Traffic Hero",     desc: "Reported 20 violations" },
];

export default function Profile() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(() => {
    try { const s = localStorage.getItem("smartcommute_user"); return s ? JSON.parse(s) : null; }
    catch { return null; }
  });
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const loginMutation    = useLoginUser();
  const registerMutation = useRegisterUser();

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      loginMutation.mutate(
        { data: { email: form.email, password: form.password } },
        { onSuccess: (data) => { localStorage.setItem("smartcommute_token", data.token); localStorage.setItem("smartcommute_user", JSON.stringify(data.user)); setUser(data.user as StoredUser); } }
      );
    } else {
      registerMutation.mutate(
        { data: { name: form.name, email: form.email, password: form.password } },
        { onSuccess: (data) => { localStorage.setItem("smartcommute_token", data.token); localStorage.setItem("smartcommute_user", JSON.stringify(data.user)); setUser(data.user as StoredUser); } }
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("smartcommute_token");
    localStorage.removeItem("smartcommute_user");
    setUser(null);
  };

  const isPending = loginMutation.isPending || registerMutation.isPending;
  const error     = loginMutation.error     || registerMutation.error;

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-24 lg:pb-8 flex flex-col">
        <div className="bg-card border-b border-border">
          <div className="max-w-3xl mx-auto px-4 py-4">
            <h1 className="text-xl font-bold text-foreground">Profile</h1>
            <p className="text-sm text-muted-foreground">Sign in to track your contributions</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full px-4 py-8">
          {/* Brand */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <User size={32} className="text-primary" />
            </div>
            <div className="text-lg font-bold text-foreground">SmartCommute India</div>
            <div className="text-sm text-muted-foreground">Track your safety contributions</div>
          </div>

          {/* Tabs */}
          <div className="bg-muted rounded-xl p-1 flex mb-6">
            <button
              onClick={() => setMode("login")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all",
                mode === "login" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
            >
              Sign In
            </button>
            <button
              onClick={() => setMode("register")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-medium transition-all",
                mode === "register" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            {mode === "register" && (
              <div className="relative">
                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-input bg-muted/30 pl-9 pr-3 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
            )}
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                required type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="Email address"
                className="w-full rounded-xl border border-input bg-muted/30 pl-9 pr-3 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                required
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Password"
                className="w-full rounded-xl border border-input bg-muted/30 pl-9 pr-10 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {error && <p className="text-xs text-destructive text-center">Invalid credentials. Please try again.</p>}

            <button type="submit" disabled={isPending}
              className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:opacity-90 transition-all"
            >
              {isPending && <Loader2 size={16} className="animate-spin" />}
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <p className="text-xs text-muted-foreground text-center mt-4">Demo: register any email/password to create an account</p>
        </div>
      </div>
    );
  }

  const earnedAchievements = ACHIEVEMENTS.filter(a => user.points >= a.points);

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      <div className="bg-card border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-foreground">Profile</h1>
          <button onClick={handleLogout} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* User card */}
        <div className="bg-primary/10 rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center">
              <User size={28} className="text-primary" />
            </div>
            <div>
              <div className="font-bold text-lg text-foreground">{user.name}</div>
              <div className="text-sm text-muted-foreground">{user.email}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Member since {new Date(user.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </div>
            </div>
          </div>
          <div className="mt-4 bg-background/40 rounded-xl p-3 flex items-center gap-3">
            <Star size={20} className="text-amber-500" />
            <div>
              <div className="text-xl font-bold text-foreground">{user.points}</div>
              <div className="text-xs text-muted-foreground">Safety Points earned</div>
            </div>
            <div className="ml-auto text-xs text-muted-foreground">
              Next: {ACHIEVEMENTS.find(a => a.points > user.points)?.label ?? "Max Level"}
            </div>
          </div>
        </div>

        {/* Achievements */}
        <div className="bg-card rounded-2xl border border-border p-4">
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
            <Award size={16} className="text-primary" /> Achievements
            <span className="text-xs text-muted-foreground font-normal ml-1">{earnedAchievements.length}/{ACHIEVEMENTS.length} unlocked</span>
          </h2>
          <div className="space-y-3">
            {ACHIEVEMENTS.map(achievement => {
              const earned = user.points >= achievement.points;
              return (
                <div key={achievement.label}
                  className={cn("flex items-center gap-3 p-3 rounded-xl", earned ? "bg-primary/5" : "bg-muted/40 opacity-60")}
                >
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", earned ? "bg-primary/20" : "bg-muted")}>
                    <Award size={16} className={earned ? "text-primary" : "text-muted-foreground"} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-foreground">{achievement.label}</div>
                    <div className="text-xs text-muted-foreground">{achievement.desc}</div>
                  </div>
                  <div className="text-xs font-semibold text-muted-foreground">{achievement.points} pts</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* How to earn */}
        <div className="bg-card rounded-2xl border border-border p-4">
          <h2 className="text-sm font-semibold mb-3 text-foreground">How to Earn Points</h2>
          <div className="space-y-2">
            {[
              { action: "Submit a violation report", points: "+10" },
              { action: "Report gets verified",      points: "+25" },
              { action: "Offer a carpool ride",      points: "+15" },
              { action: "Report gets 5 upvotes",     points: "+20" },
            ].map(item => (
              <div key={item.action} className="flex items-center justify-between py-1.5">
                <div className="flex items-center gap-2">
                  <ChevronRight size={14} className="text-primary" />
                  <span className="text-sm text-foreground">{item.action}</span>
                </div>
                <span className="text-sm font-semibold text-primary">{item.points} pts</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
