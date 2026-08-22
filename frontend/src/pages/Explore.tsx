import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import CampaignCard from "../components/campaign/CampaignCard";
import { listCampaigns } from "../services/campaigns";
import type { Campaign } from "../types";

const SORTS: { key: "newest" | "popular" | "almost_completed" | "ending_soon"; label: string }[] = [
  { key: "newest", label: "Newest" },
  { key: "popular", label: "Popular" },
  { key: "almost_completed", label: "Almost completed" },
  { key: "ending_soon", label: "Ending soon" },
];

const CATEGORIES = ["", "medical", "education", "animals", "emergency", "community", "creative", "sport", "other"];

export default function Explore() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]["key"]>("newest");
  const [category, setCategory] = useState("");

  useEffect(() => {
    const handle = setTimeout(() => {
      setLoading(true);
      listCampaigns({ search: search || undefined, sort, category: category || undefined })
        .then((data) => setCampaigns(data.results))
        .catch(() => setCampaigns([]))
        .finally(() => setLoading(false));
    }, 350);
    return () => clearTimeout(handle);
  }, [search, sort, category]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Kapilkalarni ko'rish</h1>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            className="input pl-9"
            placeholder="Qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-full sm:w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c || "Barcha kategoriyalar"}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {SORTS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSort(s.key)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              sort === s.key ? "border-primary bg-primary-soft text-primary" : "border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-20 text-center text-text-muted">Yuklanmoqda...</div>
      ) : campaigns.length === 0 ? (
        <div className="py-20 text-center text-text-muted">Hech narsa topilmadi.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => (
            <CampaignCard key={c.id} campaign={c} />
          ))}
        </div>
      )}
    </div>
  );
}
