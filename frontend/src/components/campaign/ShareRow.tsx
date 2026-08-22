import { Copy, Send, Share2 } from "lucide-react";

import { useToastStore } from "../../store/toastStore";
import QrCode from "./QrCode";

export default function ShareRow({ url, title }: { url: string; title: string }) {
  const push = useToastStore((s) => s.push);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(url);
    push("Link copied!");
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // user cancelled
      }
    }
  };

  return (
    <div className="card flex flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <QrCode value={url} size={72} />
        <div className="min-w-0 flex-1">
          <div className="mb-1 text-xs text-text-secondary">Ulashish uchun havola</div>
          <div className="truncate rounded-lg bg-surface px-3 py-2 text-xs text-text-secondary">{url}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={handleCopy} className="btn-secondary flex-1 gap-1.5 text-xs">
          <Copy size={14} /> Nusxalash
        </button>
        <a
          href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary flex-1 gap-1.5 text-xs"
        >
          <Send size={14} /> Telegram
        </a>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button onClick={handleShare} className="btn-secondary flex-1 gap-1.5 text-xs">
            <Share2 size={14} /> Ulashish
          </button>
        )}
      </div>
    </div>
  );
}
