import { useState } from "react";

import Modal from "../ui/Modal";
import { depositToGoal, getPayment, simulateProviderCallback } from "../../services/goals";
import type { Goal, PaymentProviderCode } from "../../types";
import { formatMoney } from "../../utils/format";

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000];

const PROVIDERS: { code: PaymentProviderCode; label: string }[] = [
  { code: "click", label: "Click" },
  { code: "payme", label: "Payme" },
  { code: "uzum", label: "Uzum" },
  { code: "bank_card", label: "Bank karta" },
];

interface Props {
  goal: Goal;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function DepositModal({ goal, open, onClose, onSuccess }: Props) {
  const [amount, setAmount] = useState<number | "">(25000);
  const [customAmount, setCustomAmount] = useState("");
  const [provider, setProvider] = useState<PaymentProviderCode>("click");
  const [step, setStep] = useState<"form" | "processing" | "success" | "error">("form");
  const [errorMsg, setErrorMsg] = useState("");

  const finalAmount = customAmount ? Number(customAmount) : amount || 0;

  const reset = () => {
    setStep("form");
    setErrorMsg("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    if (!finalAmount || finalAmount <= 0) {
      setErrorMsg("To'g'ri summa kiriting.");
      return;
    }
    setStep("processing");
    try {
      // Deposit creation always goes through the payment abstraction on the
      // backend (apps.payments.providers.registry) -- never marked paid here.
      const { payment } = await depositToGoal(goal.id, {
        amount: String(finalAmount),
        provider,
      });

      // MVP simplification: no real Click/Payme/Uzum sandbox credentials
      // to redirect to, so we ask a DEBUG-only endpoint to stand in for
      // the provider's callback (see services/goals.ts). Either way,
      // "paid" is only ever true once the backend says so below -- we
      // poll the real payment status rather than trusting a client timer.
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
      setErrorMsg("To'lov tasdiqlanmadi. Qayta urinib ko'ring.");
    } catch {
      setStep("error");
      setErrorMsg("To'lovni yaratishda xatolik yuz berdi.");
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title={step === "success" ? undefined : "Pul qo'shish"}>
      {step === "form" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setAmount(amt);
                  setCustomAmount("");
                }}
                className={`rounded-xl border px-2 py-2.5 text-sm transition-colors ${
                  amount === amt && !customAmount
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border text-text-secondary hover:text-text-primary"
                }`}
              >
                {formatMoney(amt, goal.currency)}
              </button>
            ))}
          </div>
          <input
            className="input"
            type="number"
            placeholder="Boshqa summa"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
          />

          <div>
            <label className="mb-1 block text-xs text-text-secondary">To'lov usuli</label>
            <div className="grid grid-cols-4 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setProvider(p.code)}
                  className={`rounded-xl border px-2 py-2 text-xs transition-colors ${
                    provider === p.code
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

          <button className="btn-primary" onClick={handleSubmit}>
            Qo'shish — {formatMoney(finalAmount || 0, goal.currency)}
          </button>
        </div>
      )}

      {step === "processing" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-text-secondary">To'lov tasdiqlanmoqda...</p>
        </div>
      )}

      {step === "success" && (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary text-2xl">✓</div>
          <h3 className="text-lg font-semibold">Rahmat!</h3>
          <p className="text-sm text-text-secondary">
            {formatMoney(finalAmount, goal.currency)} miqdoridagi mablag' kapilkangizga qo'shildi.
          </p>
          <button className="btn-primary mt-3 w-full" onClick={handleClose}>
            Yopish
          </button>
        </div>
      )}

      {step === "error" && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-sm text-danger">{errorMsg}</p>
          <button className="btn-secondary w-full" onClick={reset}>
            Qayta urinish
          </button>
        </div>
      )}
    </Modal>
  );
}
