import { motion } from "framer-motion";
import { PiggyBank, Target, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuthStore } from "../store/authStore";

const STEPS = [
  { icon: Target, title: "Maqsad yarating", text: "Nima uchun jamg'arayotganingizni va summasini kiriting." },
  { icon: Wallet, title: "Pul qo'shing", text: "Click, Payme, Uzum yoki karta orqali o'z pulingizni jamg'aring." },
  { icon: PiggyBank, title: "Xohlagan vaqt yeching", text: "Kerak bo'lsa muddatidan oldin ham yechib olishingiz mumkin." },
];

export default function Home() {
  const user = useAuthStore((s) => s.user);

  return (
    <div>
      <section className="mx-auto max-w-4xl px-6 py-20 text-center sm:py-28">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          Shaxsiy jamg'armangiz.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mx-auto mt-4 max-w-xl text-text-secondary"
        >
          Maqsad qo'ying, o'z pulingizni qo'shib boring va xohlagan vaqtingizda yeching. Faqat siz uchun — hech kim
          boshqa ko'ra olmaydi.
        </motion.p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to={user ? "/create-goal" : "/register"} className="btn-primary px-6 py-3">
            Boshlash
          </Link>
          <a href="#how" className="btn-secondary px-6 py-3">Qanday ishlaydi?</a>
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
