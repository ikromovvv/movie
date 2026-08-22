import { motion } from "framer-motion";
import { Link2, Rocket, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getSiteStats } from "../services/campaigns";
import type { SiteStats } from "../types";
import { formatMoney } from "../utils/format";

const STEPS = [
  { icon: Rocket, title: "Kapilka yarating", text: "Maqsadingiz va tavsifni kiriting, rasm yuklang." },
  { icon: Link2, title: "Linkni ulashing", text: "Har bir kapilka uchun noyob havola beriladi." },
  { icon: Wallet, title: "Pul yig'ing", text: "Click, Payme, Uzum yoki karta orqali xayr-ehson qabul qiling." },
];

export default function Home() {
  const [stats, setStats] = useState<SiteStats | null>(null);

  useEffect(() => {
    getSiteStats().then(setStats).catch(() => setStats(null));
  }, []);

  return (
    <div>
      <section className="mx-auto max-w-4xl px-6 py-20 text-center sm:py-28">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          Pul yig'ish endi oson.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mx-auto mt-4 max-w-xl text-text-secondary"
        >
          Maqsadingizni yarating, linkni ulashing va pul yig'ishni boshlang.
        </motion.p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/create-campaign" className="btn-primary px-6 py-3">Kapilka yaratish</Link>
          <a href="#how" className="btn-secondary px-6 py-3">Qanday ishlaydi?</a>
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-4xl grid-cols-3 gap-4 px-6 py-10 text-center">
          <div>
            <div className="text-2xl font-semibold sm:text-3xl">{stats?.total_campaigns ?? "—"}</div>
            <div className="mt-1 text-xs text-text-secondary sm:text-sm">Kapilkalar</div>
          </div>
          <div>
            <div className="text-2xl font-semibold sm:text-3xl">
              {stats ? formatMoney(stats.total_collected_uzs, "UZS") : "—"}
            </div>
            <div className="mt-1 text-xs text-text-secondary sm:text-sm">Yig'ilgan mablag'</div>
          </div>
          <div>
            <div className="text-2xl font-semibold sm:text-3xl">{stats?.total_users ?? "—"}</div>
            <div className="mt-1 text-xs text-text-secondary sm:text-sm">Foydalanuvchilar</div>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-4xl px-6 py-16">
        <h2 className="mb-8 text-center text-2xl font-semibold">Qanday ishlaydi?</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="card p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <step.icon size={20} />
              </div>
              <div className="mb-1 text-xs font-medium text-text-muted">Qadam {i + 1}</div>
              <h3 className="mb-1 font-medium">{step.title}</h3>
              <p className="text-sm text-text-secondary">{step.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
