import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatExperience(
  years?: number | string | null,
  style: "full" | "short" = "full"
): string {
  const num = Number(years ?? 0);
  if (!Number.isFinite(num) || num <= 0) {
    return "No experience";
  }
  const unit = num === 1 ? "year" : "years";
  return style === "short" ? `${num} ${unit}` : `${num} ${unit} experience`;
}
