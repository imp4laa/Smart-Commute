import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatDistance(km: number): string {
  return `${km.toFixed(1)} km`;
}

export function formatCurrency(amount: number): string {
  return `\u20B9${Math.round(amount)}`;
}

export function formatCarbon(grams: number): string {
  if (grams >= 1000) return `${(grams / 1000).toFixed(1)} kg CO2`;
  return `${grams} g CO2`;
}

export function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    overspeeding: "Overspeeding",
    wrong_side: "Wrong Side",
    no_helmet: "No Helmet",
    no_seatbelt: "No Seatbelt",
    other: "Other",
  };
  return labels[category] ?? category;
}

export function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    overspeeding: "#EF4444",
    wrong_side: "#F97316",
    no_helmet: "#EAB308",
    no_seatbelt: "#8B5CF6",
    other: "#6B7280",
  };
  return colors[category] ?? "#6B7280";
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    pending: "#F59E0B",
    verified: "#3B82F6",
    resolved: "#10B981",
  };
  return colors[status] ?? "#6B7280";
}
