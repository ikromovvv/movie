import { useEffect, useRef } from "react";
import type { Message } from "@/types/message";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { formatDayLabel } from "@/utils/formatDate";

interface MessageListProps {
  messages: Message[];
  currentUserId?: number;
  onDelete: (id: number) => void;
  isOtherTyping: boolean;
  otherUserName: string;
}

export function MessageList({
  messages,
  currentUserId,
  onDelete,
  isOtherTyping,
  otherUserName,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isOtherTyping]);

  let lastDay = "";

  return (
    <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-2.5">
      {messages.length === 0 && (
        <div className="flex-1 flex items-center justify-center text-sm text-muted px-4 text-center">
          Say hello — this is the start of your conversation.
        </div>
      )}
      {messages.map((message) => {
        const day = formatDayLabel(message.created_at);
        const showDivider = day !== lastDay;
        lastDay = day;
        return (
          <div key={message.id} className="flex flex-col gap-2.5">
            {showDivider && (
              <div className="flex items-center justify-center py-2">
                <span className="text-[11px] text-muted bg-surface border border-border px-3 py-1 rounded-full">
                  {day}
                </span>
              </div>
            )}
            <MessageBubble
              message={message}
              isOwn={message.sender.id === currentUserId}
              onDelete={onDelete}
            />
          </div>
        );
      })}
      {isOtherTyping && <TypingIndicator name={otherUserName} />}
      <div ref={bottomRef} />
    </div>
  );
}
