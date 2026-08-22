import { useState } from "react";
import { motion } from "framer-motion";
import { Copy, Trash2, Check } from "lucide-react";
import type { Message } from "@/types/message";
import { formatTime } from "@/utils/formatDate";

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  onDelete: (id: number) => void;
}

export function MessageBubble({ message, isOwn, onDelete }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={`group flex ${isOwn ? "justify-end" : "justify-start"} px-4`}
    >
      <div className={`max-w-[78%] sm:max-w-[60%] flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
        <div
          className={`px-3.5 py-2.5 rounded-lg text-sm leading-relaxed break-words ${
            isOwn
              ? "bg-accent-soft border border-accent/25 text-primary rounded-tr-sm"
              : "bg-surface border border-border text-primary rounded-tl-sm"
          } ${message.is_deleted ? "italic text-muted" : ""}`}
        >
          {message.content}
        </div>
        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-[11px] text-muted">{formatTime(message.created_at)}</span>
          {!message.is_deleted && (
            <div className="hidden group-hover:flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="text-muted hover:text-secondary transition-colors"
                aria-label="Copy message"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
              {isOwn && (
                <button
                  onClick={() => onDelete(message.id)}
                  className="text-muted hover:text-red-400 transition-colors"
                  aria-label="Delete message"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
