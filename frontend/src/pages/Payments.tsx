import { useEffect, useState } from "react";

import { getDashboardPayments } from "../services/goals";
import type { Payment } from "../types";
import { formatDate, formatMoney } from "../utils/format";

const STATUS_LABEL: Record<string, string> = {
  pending: "Kutilmoqda",
  processing: "Jarayonda",
  paid: "Bajarildi",
  failed: "Muvaffaqiyatsiz",
  cancelled: "Bekor qilindi",
  refunded: "Qaytarildi",
};

export default function Payments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboardPayments()
      .then(setPayments)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">To'lovlar tarixi</h1>
      {loading ? (
        <p className="text-text-muted">Yuklanmoqda...</p>
      ) : payments.length === 0 ? (
        <p className="text-text-muted">Hozircha to'lovlar yo'q.</p>
      ) : (
        <div className="card divide-y divide-border">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-sm font-medium">
                  {p.type === "deposit" ? "Qo'shildi" : "Yechildi"} · {formatMoney(p.amount, p.currency)}
                </div>
                <div className="text-xs text-text-secondary">
                  {p.provider} · {formatDate(p.created_at)}
                  {p.reason && ` · ${p.reason}`}
                  {p.is_auto && " · avtomatik"}
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs ${
                  p.status === "paid" ? "bg-primary-soft text-primary" : "bg-surface text-text-secondary"
                }`}
              >
                {STATUS_LABEL[p.status] ?? p.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
