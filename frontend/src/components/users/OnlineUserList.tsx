import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import type { PublicUser } from "@/types/user";

interface OnlineUserListProps {
  users: PublicUser[];
  isLoading: boolean;
  onChat: (user: PublicUser) => void;
}

export function OnlineUserList({ users, isLoading, onChat }: OnlineUserListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-16 rounded-md bg-surface border border-border animate-pulse" />
        ))}
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <p className="text-sm text-muted text-center py-8">No one else is online right now.</p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {users.map((user) => (
        <div
          key={user.id}
          className="flex items-center gap-3 p-3 rounded-md bg-surface border border-border"
        >
          <Avatar name={user.display_name || user.username} src={user.avatar} online showStatus />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-primary truncate">
              {user.display_name || user.username}
            </p>
            <p className="text-xs text-muted">{user.country || "Somewhere"}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onChat(user)}>
            Chat
          </Button>
        </div>
      ))}
    </div>
  );
}
