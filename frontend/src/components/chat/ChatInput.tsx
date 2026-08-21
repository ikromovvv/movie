import { useState, KeyboardEvent } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (content: string) => void;
  onTyping: () => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, onTyping, disabled }: ChatInputProps) {
  const [value, setValue] = useState("");

  const handleSend = () => {
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-border p-3 flex items-end gap-2 bg-bg">
      <textarea
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onTyping();
        }}
        onKeyDown={handleKeyDown}
        placeholder={disabled ? "This conversation has ended" : "Type a message…"}
        rows={1}
        disabled={disabled}
        maxLength={2000}
        className="flex-1 resize-none bg-surface border border-border rounded-md px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-accent/60 max-h-32 disabled:opacity-50"
      />
      <button
        onClick={handleSend}
        disabled={!value.trim() || disabled}
        className="shrink-0 w-10 h-10 rounded-md bg-accent text-black flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-accent-hover transition-colors"
        aria-label="Send message"
      >
        <Send size={16} />
      </button>
    </div>
  );
}
