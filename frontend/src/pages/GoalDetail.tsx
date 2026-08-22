import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import DepositModal from "../components/payment/DepositModal";
import WithdrawModal from "../components/payment/WithdrawModal";
import ProgressBar from "../components/ui/ProgressBar";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { useGoalSocket } from "../hooks/useGoalSocket";
import { getGoal } from "../services/goals";
import type { Goal } from "../types";
import { daysLeft, formatMoney } from "../utils/format";

export default function GoalDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const g = await getGoal(slug);
      setGoal(g);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useGoalSocket(goal?.id, (event) => {
    setGoal((prev) =>
      prev ? { ...prev, current_amount: event.current_amount, progress: event.progress, status: event.status as Goal["status"] } : prev
    );
  });

  useDocumentMeta({
    title: goal ? `${goal.title} — Online Kapilka` : "Online Kapilka",
    description: goal?.description,
    image: goal?.image,
  });

  if (loading) return <div className="py-20 text-center text-text-muted">Yuklanmoqda...</div>;
  if (!goal) return <div className="py-20 text-center text-text-muted">Kapilka topilmadi.</div>;

  const remaining = daysLeft(goal.deadline);
  const closed = goal.status === "withdrawn" || goal.status === "cancelled";
  const hasBalance = Number(goal.current_amount) > 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div className="mb-6 aspect-[16/9] w-full overflow-hidden rounded-2xl bg-surface">
        {goal.image ? (
          <img src={goal.image} alt={goal.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">Online Kapilka</div>
        )}
      </div>

      <h1 className="mb-2 text-2xl font-semibold">{goal.title}</h1>
      {goal.description && <p className="mb-6 whitespace-pre-line text-text-secondary">{goal.description}</p>}

      <div className="card mb-6 p-5">
        <div className="mb-2 flex items-end justify-between">
          <span className="text-2xl font-semibold">{formatMoney(goal.current_amount, goal.currency)}</span>
          <span className="text-sm text-text-secondary">{formatMoney(goal.target_amount, goal.currency)} dan</span>
        </div>
        <ProgressBar progress={goal.progress} className="mb-3" />

        <div className="flex items-center justify-between text-sm text-text-secondary">
          <span>
            {goal.status === "completed"
              ? "Maqsadga yetdi"
              : goal.status === "withdrawn"
                ? "Yechib olindi"
                : "Faol"}
          </span>
          {remaining !== null && !closed && <span>{remaining} kun qoldi</span>}
        </div>

        {goal.deadline && !closed && (
          <div className="mt-3 rounded-xl border border-border bg-surface p-3 text-xs text-text-secondary">
            Muddat tugaganda qolgan mablag' avtomatik ravishda ulangan kartangizga o'tkaziladi.
          </div>
        )}

        {closed ? (
          <div className="mt-4 rounded-xl border border-border bg-surface p-3 text-center text-sm text-text-secondary">
            Ushbu kapilka yakunlandi.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn-primary" onClick={() => setDepositOpen(true)}>
              Pul qo'shish
            </button>
            <button className="btn-secondary" disabled={!hasBalance} onClick={() => setWithdrawOpen(true)}>
              Yechib olish
            </button>
          </div>
        )}
      </div>

      <DepositModal
        goal={goal}
        open={depositOpen}
        onClose={() => setDepositOpen(false)}
        onSuccess={load}
      />
      <WithdrawModal
        goal={goal}
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        onSuccess={load}
      />
    </div>
  );
}
