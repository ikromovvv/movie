import type { Currency } from "../types";

const LOCALE: Record<Currency, string> = {
  UZS: "uz-UZ",
  USD: "en-US",
  EUR: "de-DE",
};

export function formatMoney(amount: string | number, currency: Currency = "UZS"): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return `0 ${currency}`;
  const formatted = new Intl.NumberFormat(LOCALE[currency] ?? "en-US", {
    maximumFractionDigits: 0,
  }).format(num);
  return `${formatted} ${currency}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("uz-UZ", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

export function daysLeft(deadline: string | null | undefined): number | null {
  if (!deadline) return null;
  const diff = new Date(deadline).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
