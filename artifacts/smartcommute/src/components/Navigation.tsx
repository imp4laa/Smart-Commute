import { Link, useLocation } from "wouter";
import { MapPin, BarChart3, AlertTriangle, Users, User } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", icon: MapPin, label: "Map" },
  { href: "/dashboard", icon: BarChart3, label: "Dashboard" },
  { href: "/report", icon: AlertTriangle, label: "Report" },
  { href: "/carpool", icon: Users, label: "Carpool" },
  { href: "/profile", icon: User, label: "Profile" },
];

export function Navigation() {
  const [location] = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[1000] glass-panel border-t border-border">
      <div className="flex items-center justify-around px-2 py-2">
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = location === href || (href !== "/" && location.startsWith(href));
          return (
            <Link key={href} href={href}>
              <div className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all duration-200 cursor-pointer",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )}>
                <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                <span className={cn("text-xs font-medium", active ? "text-primary" : "")}>{label}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
