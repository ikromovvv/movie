import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Sparkline from "../components/dashboard/Sparkline";
import StatCard from "../components/dashboard/StatCard";
import ProgressBar from "../components/ui/ProgressBar";
import {
  getDashboardAnalytics,
  getDashboardCampaigns,
  getDashboardOverview,
  type DashboardAnalytics,
  type DashboardOverview,
} from "../services/campaigns";
import { useToastStore } from "../store/toastStore";
import type { Campaign } from "../types";
import { formatMoney } from "../utils/format";

export default function Dashboard() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const push = useToastStore((s) => s.push);

  useEffect(() => {
    getDashboardOverview().then(setOverview).catch(() => {});
    getDashboardCampaigns().then(setCampaigns).catch(() => {});
    getDashboardAnalytics().then(setAnalytics).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>

      <div className="mb-8 grid grid-cols-3 gap-3">
        <StatCard label="Yig'ilgan mablag'" value={overview ? formatMoney(overview.total_collected, "UZS") : "—"} />
        <StatCard label="Faol kapilkalar" value={overview?.active_campaigns ?? "—"} />
        <StatCard label="Xayr-ehsonlar" value={overview?.total_donations ?? "—"} />
      </div>

      {analytics && analytics.campaigns.length > 0 && (
        <div className="card mb-8 p-5">
          <h3 className="mb-3 font-medium">Yig'ilgan mablag' dinamikasi</h3>
          <Sparkline points={analytics.campaigns.map((c) => Number(c.collected_amount))} />
        </div>
      )}

      <div className="mb-8">
        <h2 className="mb-3 font-medium">Mening kapilkalarim</h2>
        <div className="flex flex-col gap-3">
          {campaigns.map((c) => (
            <div key={c.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{c.title}</div>
                <div className="mt-1 text-xs text-text-secondary">
                  {formatMoney(c.collected_amount, c.currency)} / {formatMoney(c.goal_amount, c.currency)}
                </div>
                <ProgressBar progress={c.progress} className="mt-2 max-w-xs" />
              </div>
              <div className="flex shrink-0 gap-2">
                <Link to={`/c/${c.slug}`} className="btn-secondary text-xs">Ko'rish</Link>
                <button
                  className="btn-secondary text-xs"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/c/${c.slug}`);
                    push("Link copied!");
                  }}
                >
                  Ulashish
                </button>
              </div>
            </div>
          ))}
          {campaigns.length === 0 && <p className="text-sm text-text-muted">Hali kapilka yaratmagansiz.</p>}
        </div>
      </div>

      {analytics && analytics.recent_donations.length > 0 && (
        <div>
          <h2 className="mb-3 font-medium">So'nggi xayr-ehsonlar</h2>
          <div className="card divide-y divide-border p-2">
            {analytics.recent_donations.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{d.display_name}</span>
                <span className="font-medium text-primary">{formatMoney(d.amount, d.currency)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
