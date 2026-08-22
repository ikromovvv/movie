import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Sparkline from "../components/dashboard/Sparkline";
import StatCard from "../components/dashboard/StatCard";
import ProgressBar from "../components/ui/ProgressBar";
import {
  getDashboardAnalytics,
  getDashboardGoals,
  getDashboardOverview,
  type DashboardAnalytics,
  type DashboardOverview,
} from "../services/goals";
import type { Goal } from "../types";
import { formatMoney } from "../utils/format";

export default function Dashboard() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);

  useEffect(() => {
    getDashboardOverview().then(setOverview).catch(() => {});
    getDashboardGoals().then(setGoals).catch(() => {});
    getDashboardAnalytics().then(setAnalytics).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>

      <div className="mb-8 grid grid-cols-3 gap-3">
        <StatCard label="Jami jamg'arilgan" value={overview ? formatMoney(overview.total_saved, "UZS") : "—"} />
        <StatCard label="Faol maqsadlar" value={overview?.active_goals ?? "—"} />
        <StatCard label="Depozitlar" value={overview?.total_deposits ?? "—"} />
      </div>

      {analytics && analytics.goals.length > 0 && (
        <div className="card mb-8 p-5">
          <h3 className="mb-3 font-medium">Jamg'arma dinamikasi</h3>
          <Sparkline points={analytics.goals.map((g) => Number(g.current_amount))} />
        </div>
      )}

      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Mening maqsadlarim</h2>
          <Link to="/create-goal" className="text-sm text-primary">+ Yangi maqsad</Link>
        </div>
        <div className="flex flex-col gap-3">
          {goals.map((g) => (
            <Link
              key={g.id}
              to={`/goals/${g.slug}`}
              className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium">{g.title}</div>
                <div className="mt-1 text-xs text-text-secondary">
                  {formatMoney(g.current_amount, g.currency)} / {formatMoney(g.target_amount, g.currency)}
                </div>
                <ProgressBar progress={g.progress} className="mt-2 max-w-xs" />
              </div>
              <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs text-text-secondary">
                {g.status}
              </span>
            </Link>
          ))}
          {goals.length === 0 && <p className="text-sm text-text-muted">Hali maqsad yaratmagansiz.</p>}
        </div>
      </div>

      {analytics && analytics.recent_payments.length > 0 && (
        <div>
          <h2 className="mb-3 font-medium">So'nggi operatsiyalar</h2>
          <div className="card divide-y divide-border p-2">
            {analytics.recent_payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{p.type === "deposit" ? "Qo'shildi" : "Yechildi"}</span>
                <span className={`font-medium ${p.type === "deposit" ? "text-primary" : "text-text-secondary"}`}>
                  {p.type === "deposit" ? "+" : "-"}
                  {formatMoney(p.amount, p.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
