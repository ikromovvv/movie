import type { Donation } from "../../types";
import { formatMoney } from "../../utils/format";

export default function DonorList({ donations }: { donations: Donation[] }) {
  if (donations.length === 0) {
    return <p className="py-6 text-center text-sm text-text-muted">Hozircha xayr-ehson yo'q. Birinchi bo'ling!</p>;
  }
  return (
    <div className="flex flex-col divide-y divide-border">
      {donations.map((d) => (
        <div key={d.id} className="flex items-start justify-between gap-3 py-3">
          <div>
            <div className="text-sm font-medium">{d.display_name}</div>
            {d.message && <div className="mt-0.5 text-sm text-text-secondary">{d.message}</div>}
          </div>
          <div className="shrink-0 text-sm font-medium text-primary">{formatMoney(d.amount, d.currency)}</div>
        </div>
      ))}
    </div>
  );
}
