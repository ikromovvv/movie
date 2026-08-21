import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface MatchingOverlayProps {
  onCancel: () => void;
}

export function MatchingOverlay({ onCancel }: MatchingOverlayProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-bg/95 backdrop-blur-sm px-4"
    >
      <motion.div
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        className="w-20 h-20 rounded-full bg-accent-soft border border-accent/30 flex items-center justify-center"
      >
        <Loader2 size={30} className="text-accent animate-spin" />
      </motion.div>
      <div className="text-center">
        <p className="text-primary font-medium">Finding someone…</p>
        <p className="text-sm text-muted mt-1">Hang tight, this usually takes a few seconds.</p>
      </div>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </motion.div>
  );
}
