import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Modal from "../ui/Modal";
import { getPayment, listLinkedCards, simulateProviderCallback, withdrawFromGoal } from "../../services/goals";
import type { Goal, LinkedCard } from "../../types";
import { formatMoney } from "../../utils/format";

interface Props {
  goal: Goal;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function WithdrawModal({ goal, open, onClose, onSuccess }: Props) {
  const navigate = useNavigate();
  const isEarly = !goal.is_past_deadline;
  const [cards, setCards] = useState<LinkedCard[]>([]);
  const [amount, setAmount] = useState(goal.current_amount);
  const [reason, setReason] = useState("");
  const [cardId, setCardId] = useState<number | null>(null);
  const [step, setStep] = useState<"form" | "processing" | "success" | "error">("form");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setAmount(goal.current_amount);
    setReason("");
    setStep("form");
    setErrorMsg("");
    listLinkedCards().then((list) => {
      setCards(list);
      setCardId(list.find((c) => c.is_default)?.id ?? list[0]?.id ?? null);
    });
  }, [open, goal.current_amount]);

  const handleClose = () => {
    setStep("form");
    setErrorMsg("");
    onClose();
  };

  const handleSubmit = async () => {
    if (!cardId) {
      setErrorMsg("Avval karta ulang.");
      return;
    }
    if (isEarly && !reason.trim()) {
      setErrorMsg("Muddatidan oldin yechib olish uchun sababni kiriting.");
      return;
    }
    setStep("processing");
    try {
      // Same idempotent backend-confirmed state machine as a deposit; the
      // balance is only decremented once the payment is confirmed paid.
      const { payment } = await withdrawFromGoal(goal.id, {
        amount,
        reason: isEarly ? reason.trim() : undefined,
        linked_card_id: cardId,
      });

      await simulateProviderCallback(payment.id);

      for (let i = 0; i < 10; i++) {
        const latest = await getPayment(payment.id);
        if (latest.status === "paid") {
          setStep("success");
          onSuccess();
          return;
        }
        if (["failed", "cancelled"].includes(latest.status)) break;
        await new Promise((r) => setTimeout(r, 400));
      }
      setStep("error");
      setErrorMsg("Yechib olish tasdiqlanmadi. Qayta urinib ko'ring.");
    } catch (err: unknown) {
      setStep("error");
      const detail = (err as { response?: { data?: Record<string, string | string[]> } })?.response?.data;
      setErrorMsg(detail ? Object.values(detail).flat().join(" ") : "Xatolik yuz berdi.");
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title={step === "success" ? undefined : "Pulni yechib olish"}>
      {step === "form" && (
        <div className="flex flex-col gap-4">
          {cards.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-3 text-center text-sm text-text-secondary">
              Yechib olish uchun avval karta ulashingiz kerak.
              <button className="btn-primary mt-3 w-full" onClick={() => navigate("/settings")}>
                Karta ulash
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">Summasi</label>
                <input
                  className="input"
                  type="number"
                  max={goal.current_amount}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <p className="mt-1 text-xs text-text-muted">
                  Mavjud: {formatMoney(goal.current_amount, goal.currency)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs text-text-secondary">Karta</label>
                <select className="input" value={cardId ?? ""} onChange={(e) => setCardId(Number(e.target.value))}>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.brand.toUpperCase()} {c.masked_display}
                    </option>
                  ))}
                </select>
              </div>

              {isEarly ? (
                <div>
                  <label className="mb-1 block text-xs text-text-secondary">
                    Sabab (muddatidan oldin yechib olish uchun majburiy)
                  </label>
                  <textarea
                    className="input min-h-[70px]"
                    placeholder="Nima uchun hozir yechib olyapsiz?"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
              ) : (
                <p className="text-xs text-text-muted">Muddat tugagan, sabab talab qilinmaydi.</p>
              )}

              {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

              <button className="btn-primary" onClick={handleSubmit}>
                Yechib olish — {formatMoney(amount || 0, goal.currency)}
              </button>
            </>
          )}
        </div>
      )}

      {step === "processing" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-text-secondary">Yechib olish tasdiqlanmoqda...</p>
        </div>
      )}

      {step === "success" && (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary text-2xl">✓</div>
          <h3 className="text-lg font-semibold">Yechib olindi!</h3>
          <p className="text-sm text-text-secondary">Mablag' kartangizga yuborildi.</p>
          <button className="btn-primary mt-3 w-full" onClick={handleClose}>
            Yopish
          </button>
        </div>
      )}

      {step === "error" && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-sm text-danger">{errorMsg}</p>
          <button className="btn-secondary w-full" onClick={() => setStep("form")}>
            Qayta urinish
          </button>
        </div>
      )}
    </Modal>
  );
}
