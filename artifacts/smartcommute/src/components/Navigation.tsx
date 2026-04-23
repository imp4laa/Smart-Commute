import { Link, useLocation } from "wouter";
import { MapPin, BarChart3, AlertTriangle, Users, User, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts";

const navItems = [
  { href: "/",          icon: MapPin,       label: "Map" },
  { href: "/dashboard", icon: BarChart3,    label: "Dashboard" },
  { href: "/report",    icon: AlertTriangle,label: "Report" },
  { href: "/carpool",   icon: Users,        label: "Carpool" },
  { href: "/profile",   icon: User,         label: "Profile" },
];

export function Navigation() {
  const [location] = useLocation();
  const { dark, toggleDark } = useTheme();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[1000] glass-panel border-t border-border">
      <div className="flex items-center justify-around px-1 py-2">
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = location === href || (href !== "/" && location.startsWith(href));
          return (
            <Link key={href} href={href}>
              <div className={cn(
                "flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl transition-all duration-200 cursor-pointer",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )}>
                <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                <span className={cn("text-[10px] font-medium", active ? "text-primary" : "")}>{label}</span>
              </div>
            </Link>
          );
        })}

        {/* Dark mode toggle */}
        <button
          onClick={toggleDark}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl transition-all duration-200 text-muted-foreground hover:text-foreground hover:bg-muted/60"
          aria-label="Toggle dark mode"
        >
          {dark ? <Sun size={20} strokeWidth={2} /> : <Moon size={20} strokeWidth={2} />}
          <span className="text-[10px] font-medium">{dark ? "Light" : "Dark"}</span>
        </button>
      </div>
    </nav>
  );
}
