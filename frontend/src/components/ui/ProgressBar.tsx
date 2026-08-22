import { motion } from "framer-motion";

interface Props {
  progress: number; // 0-100
  className?: string;
}

export default function ProgressBar({ progress, className = "" }: Props) {
  const clamped = Math.min(100, Math.max(0, progress));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-surface ${className}`}>
      <motion.div
        className="h-full rounded-full bg-primary"
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}
