import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MoreVertical, Flag, UserX, LogOut, Shuffle } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { PublicUser } from "@/types/user";
import * as chatService from "@/services/chat";

interface ChatHeaderProps {
  otherUser: PublicUser | null;
  conversationId: number;
  onLeave: () => void;
  onFindSomeoneElse: () => void;
}

const REPORT_REASONS = ["Harassment", "Spam", "Inappropriate content", "Underage user", "Other"];

export function ChatHeader({ otherUser, conversationId, onLeave, onFindSomeoneElse }: ChatHeaderProps) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDescription, setReportDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleBlock = async () => {
    if (!otherUser) return;
    try {
      await chatService.blockUser(otherUser.id);
    } finally {
      onLeave();
    }
  };

  const handleReport = async () => {
    if (!otherUser) return;
    setSubmitting(true);
    try {
      await chatService.reportUser(otherUser.id, {
        reason: reportReason,
        description: reportDescription,
        conversation_id: conversationId,
      });
    } finally {
      setSubmitting(false);
      setReportOpen(false);
      setReportDescription("");
    }
  };

  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-bg sticky top-0 z-10">
      <button
        onClick={() => navigate("/discover")}
        className="text-secondary hover:text-primary transition-colors"
        aria-label="Back"
      >
        <ArrowLeft size={20} />
      </button>
      <Avatar
        name={otherUser?.display_name || otherUser?.username || "?"}
        src={otherUser?.avatar}
        online={otherUser?.is_online}
        showStatus
      />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-primary truncate">
          {otherUser?.display_name || otherUser?.username || "Stranger"}
        </p>
        <p className="text-xs text-muted">{otherUser?.is_online ? "Online" : "Offline"}</p>
      </div>

      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="text-secondary hover:text-primary transition-colors p-1"
          aria-label="More options"
        >
          <MoreVertical size={20} />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-9 z-20 w-52 bg-surface border border-border rounded-md py-1 shadow-lg">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setFindOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-bg text-left"
              >
                <Shuffle size={15} /> Find someone else
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setLeaveOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-bg text-left"
              >
                <LogOut size={15} /> Leave conversation
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setReportOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-bg text-left"
              >
                <Flag size={15} /> Report user
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setBlockOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-bg text-left"
              >
                <UserX size={15} /> Block user
              </button>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={onLeave}
        title="Leave conversation?"
        description="You will no longer receive messages in this conversation."
        confirmLabel="Leave"
        danger
      />

      <ConfirmModal
        isOpen={blockOpen}
        onClose={() => setBlockOpen(false)}
        onConfirm={handleBlock}
        title="Block this user?"
        description="They won't be able to match with you or message you again."
        confirmLabel="Block"
        danger
      />

      <ConfirmModal
        isOpen={findOpen}
        onClose={() => setFindOpen(false)}
        onConfirm={onFindSomeoneElse}
        title="Find someone else?"
        description="This will leave your current conversation and start a new match."
        confirmLabel="Find someone else"
      />

      <Modal isOpen={reportOpen} onClose={() => setReportOpen(false)} title="Report user">
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-sm text-secondary block mb-1.5">Reason</label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full bg-bg border border-border rounded-md px-3 py-2 text-sm text-primary focus:outline-none focus:border-accent/60"
            >
              {REPORT_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-secondary block mb-1.5">Details (optional)</label>
            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              rows={3}
              className="w-full bg-bg border border-border rounded-md px-3 py-2 text-sm text-primary focus:outline-none focus:border-accent/60 resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 mt-1">
            <Button variant="ghost" size="sm" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleReport} disabled={submitting}>
              Submit report
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
