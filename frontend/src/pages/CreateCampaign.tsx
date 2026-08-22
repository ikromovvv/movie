import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

import { createCampaign } from "../services/campaigns";
import { useToastStore } from "../store/toastStore";

const schema = z.object({
  title: z.string().min(4, "Kamida 4 belgi"),
  goal_amount: z.string().min(1, "Maqsad summasini kiriting"),
  currency: z.enum(["UZS", "USD", "EUR"]),
  description: z.string().min(10, "Kamida 10 belgi"),
  deadline: z.string().optional(),
  category: z.string().min(1),
  allow_anonymous: z.boolean(),
  show_donors: z.boolean(),
  show_collected_amount: z.boolean(),
  allow_comments: z.boolean(),
});
type FormData = z.infer<typeof schema>;

export default function CreateCampaign() {
  const navigate = useNavigate();
  const push = useToastStore((s) => s.push);
  const [image, setImage] = useState<File | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      currency: "UZS",
      category: "other",
      allow_anonymous: true,
      show_donors: true,
      show_collected_amount: true,
      allow_comments: true,
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      const campaign = await createCampaign({ ...data, image, deadline: data.deadline || null });
      setCreatedSlug(campaign.slug);
    } catch {
      push("Xatolik yuz berdi. Qayta urinib ko'ring.");
    }
  };

  const shareUrl = createdSlug ? `${window.location.origin}/c/${createdSlug}` : "";

  if (createdSlug) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="mb-2 text-2xl font-semibold">Kapilka yaratildi!</h1>
        <p className="mb-6 text-text-secondary">Ushbu havolani do'stlaringiz bilan ulashing.</p>
        <div className="card flex items-center justify-between gap-2 p-3">
          <span className="truncate text-sm text-text-secondary">{shareUrl}</span>
          <button
            className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            onClick={() => {
              navigator.clipboard.writeText(shareUrl);
              push("Link copied!");
            }}
          >
            Nusxalash
          </button>
        </div>
        <button className="btn-primary mt-6 w-full" onClick={() => navigate(`/c/${createdSlug}`)}>
          Kapilkani ko'rish
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Kapilka yaratish</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm text-text-secondary">Sarlavha</label>
          <input className="input" placeholder="Masalan: Operatsiya uchun yordam" {...register("title")} />
          {errors.title && <p className="mt-1 text-xs text-danger">{errors.title.message}</p>}
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-sm text-text-secondary">Maqsad summasi</label>
            <input className="input" type="number" placeholder="1000000" {...register("goal_amount")} />
            {errors.goal_amount && <p className="mt-1 text-xs text-danger">{errors.goal_amount.message}</p>}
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
          <label className="mb-1 block text-sm text-text-secondary">Kategoriya</label>
          <select className="input" {...register("category")}>
            <option value="medical">Tibbiyot</option>
            <option value="education">Ta'lim</option>
            <option value="animals">Hayvonlar</option>
            <option value="emergency">Favqulodda</option>
            <option value="community">Jamiyat</option>
            <option value="creative">Ijodiy</option>
            <option value="sport">Sport</option>
            <option value="other">Boshqa</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm text-text-secondary">Tavsif</label>
          <textarea className="input min-h-[120px]" placeholder="Kapilka haqida batafsil yozing..." {...register("description")} />
          {errors.description && <p className="mt-1 text-xs text-danger">{errors.description.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-sm text-text-secondary">Rasm</label>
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
        </div>

        <div className="card flex flex-col gap-3 p-4">
          <label className="flex items-center justify-between text-sm">
            Anonim xayr-ehsonlarga ruxsat berish
            <input type="checkbox" {...register("allow_anonymous")} />
          </label>
          <label className="flex items-center justify-between text-sm">
            Xayriya beruvchilar ismini ko'rsatish
            <input type="checkbox" {...register("show_donors")} />
          </label>
          <label className="flex items-center justify-between text-sm">
            Yig'ilgan summani ko'rsatish
            <input type="checkbox" {...register("show_collected_amount")} />
          </label>
          <label className="flex items-center justify-between text-sm">
            Izohlarga ruxsat berish
            <input type="checkbox" {...register("allow_comments")} />
          </label>
        </div>

        <button className="btn-primary" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Yaratilmoqda..." : "Kapilka yaratish"}
        </button>
      </form>
    </div>
  );
}
