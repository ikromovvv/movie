import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

import { createGoal } from "../services/goals";
import { useToastStore } from "../store/toastStore";

const schema = z.object({
  title: z.string().min(4, "Kamida 4 belgi"),
  target_amount: z.string().min(1, "Maqsad summasini kiriting"),
  currency: z.enum(["UZS", "USD", "EUR"]),
  description: z.string().optional(),
  deadline: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function CreateGoal() {
  const navigate = useNavigate();
  const push = useToastStore((s) => s.push);
  const [image, setImage] = useState<File | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { currency: "UZS" },
  });

  const onSubmit = async (data: FormData) => {
    try {
      const goal = await createGoal({ ...data, description: data.description ?? "", image, deadline: data.deadline || null });
      push("Kapilka yaratildi!");
      navigate(`/goals/${goal.slug}`);
    } catch {
      push("Xatolik yuz berdi. Qayta urinib ko'ring.");
    }
  };

  return (
    <div className="mx-auto max-w-lg px-6 py-8">
      <h1 className="mb-2 text-2xl font-semibold">Yangi maqsad yaratish</h1>
      <p className="mb-6 text-sm text-text-secondary">
        Bu — shaxsiy jamg'arma maqsadingiz. Faqat siz o'zingizning pulingizni qo'shasiz va xohlagan vaqtingizda
        yechib olasiz.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm text-text-secondary">Sarlavha</label>
          <input className="input" placeholder="Masalan: Yangi PC uchun" {...register("title")} />
          {errors.title && <p className="mt-1 text-xs text-danger">{errors.title.message}</p>}
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-sm text-text-secondary">Maqsad summasi</label>
            <input className="input" type="number" placeholder="1000000" {...register("target_amount")} />
            {errors.target_amount && <p className="mt-1 text-xs text-danger">{errors.target_amount.message}</p>}
          </div>
          <div className="w-28">
            <label className="mb-1 block text-sm text-text-secondary">Valyuta</label>
            <select className="input" {...register("currency")}>
              <option value="UZS">UZS</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm text-text-secondary">Tavsif (ixtiyoriy)</label>
          <textarea className="input min-h-[100px]" placeholder="Maqsadingiz haqida yozing..." {...register("description")} />
        </div>

        <div>
          <label className="mb-1 block text-sm text-text-secondary">Rasm (ixtiyoriy)</label>
          <input
            className="input"
            type="file"
            accept="image/*"
            onChange={(e) => setImage(e.target.files?.[0] ?? null)}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-text-secondary">Muddat (ixtiyoriy)</label>
          <input className="input" type="date" {...register("deadline")} />
          <p className="mt-1 text-xs text-text-muted">
            Muddat tugaganda yig'ilgan mablag' avtomatik ravishda ulangan kartangizga o'tkaziladi.
          </p>
        </div>

        <button className="btn-primary" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Yaratilmoqda..." : "Maqsad yaratish"}
        </button>
      </form>
    </div>
  );
}
