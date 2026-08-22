import { Trash2 } from "lucide-react";
import { useState } from "react";

import { deleteComment, postComment } from "../../services/campaigns";
import { useAuthStore } from "../../store/authStore";
import type { Comment } from "../../types";
import { formatDate } from "../../utils/format";

interface Props {
  campaignId: number;
  allowComments: boolean;
  initialComments: Comment[];
}

export default function CommentSection({ campaignId, allowComments, initialComments }: Props) {
  const [comments, setComments] = useState(initialComments);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const user = useAuthStore((s) => s.user);

  const handlePost = async () => {
    if (!text.trim()) return;
    setPosting(true);
    try {
      const comment = await postComment(campaignId, text.trim());
      setComments((prev) => [comment, ...prev]);
      setText("");
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (id: number) => {
    await deleteComment(id);
    setComments((prev) => prev.filter((c) => c.id !== id));
  };

  if (!allowComments) return null;

  return (
    <div>
      <h3 className="mb-3 font-medium">Izohlar</h3>
      {user ? (
        <div className="mb-4 flex gap-2">
          <input
            className="input"
            placeholder="Izoh qoldiring..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handlePost()}
          />
          <button className="btn-secondary shrink-0" disabled={posting} onClick={handlePost}>
            Yuborish
          </button>
        </div>
      ) : (
        <p className="mb-4 text-sm text-text-muted">Izoh qoldirish uchun tizimga kiring.</p>
      )}
      <div className="flex flex-col gap-3">
        {comments.map((c) => (
          <div key={c.id} className="card p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{c.user.username}</span>
              <div className="flex items-center gap-2 text-xs text-text-muted">
                {formatDate(c.created_at)}
                {(user?.id === c.user.id || user?.username === c.user.username) && (
                  <button onClick={() => handleDelete(c.id)} className="text-text-muted hover:text-danger">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-sm text-text-secondary">{c.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
