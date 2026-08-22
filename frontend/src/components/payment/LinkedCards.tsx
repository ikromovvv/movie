import { CreditCard, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { addLinkedCard, deleteLinkedCard, listLinkedCards } from "../../services/goals";
import { useToastStore } from "../../store/toastStore";
import type { CardBrand, LinkedCard } from "../../types";

const BRANDS: CardBrand[] = ["uzcard", "humo", "visa", "mastercard", "other"];

export default function LinkedCards() {
  const [cards, setCards] = useState<LinkedCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [brand, setBrand] = useState<CardBrand>("uzcard");
  const [last4, setLast4] = useState("");
  const [adding, setAdding] = useState(false);
  const push = useToastStore((s) => s.push);

  const load = () => {
    setLoading(true);
    listLinkedCards()
      .then(setCards)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleAdd = async () => {
    if (!/^\d{4}$/.test(last4)) {
      push("Kartaning oxirgi 4 raqamini kiriting.");
      return;
    }
    setAdding(true);
    try {
      // Mock/stub add-card flow -- this is not a real PCI-compliant card
      // capture; only the last 4 digits are ever sent, never a full PAN/CVV.
      await addLinkedCard({ brand, last4, is_default: cards.length === 0 });
      setLast4("");
      load();
      push("Karta ulandi!");
    } catch {
      push("Kartani ulashda xatolik yuz berdi.");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteLinkedCard(id);
      load();
    } catch {
      push("Kartani o'chirishda xatolik yuz berdi.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {loading ? (
        <p className="text-sm text-text-muted">Yuklanmoqda...</p>
      ) : cards.length === 0 ? (
        <p className="text-sm text-text-muted">Hali karta ulanmagan.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {cards.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
              <div className="flex items-center gap-2">
                <CreditCard size={18} className="text-text-muted" />
                <span className="text-sm">
                  {c.brand.toUpperCase()} {c.masked_display}
                </span>
                {c.is_default && (
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] text-primary">Asosiy</span>
                )}
              </div>
              <button onClick={() => handleDelete(c.id)} className="text-text-muted hover:text-danger">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card flex flex-col gap-3 p-4">
        <div className="flex gap-2">
          <select className="input w-32" value={brand} onChange={(e) => setBrand(e.target.value as CardBrand)}>
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b.toUpperCase()}
              </option>
            ))}
          </select>
          <input
            className="input flex-1"
            placeholder="Oxirgi 4 raqam (masalan: 4242)"
            maxLength={4}
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <button className="btn-secondary" disabled={adding} onClick={handleAdd}>
          {adding ? "Ulanmoqda..." : "Karta qo'shish"}
        </button>
      </div>
    </div>
  );
}
