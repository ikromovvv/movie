import { FormEvent, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/authStore";
import * as authService from "@/services/auth";
import { apiErrorMessage } from "@/services/api";

export default function Profile() {
  const { user } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const [bio, setBio] = useState(user?.bio || "");
  const [avatar, setAvatar] = useState(user?.avatar || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const isAnonymous = user.is_anonymous_user;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const updated = await authService.updateMe({ bio, avatar });
      setUser(updated);
      setMessage("Profile updated.");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update profile."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 max-w-xl w-full mx-auto px-4 py-8 flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <Avatar name={user.display_name || user.username} src={user.avatar} size="lg" />
        <div>
          <h1 className="text-lg font-semibold text-primary">
            {user.display_name || user.username}
          </h1>
          <p className="text-sm text-muted">
            Joined {new Date(user.date_joined).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface border border-border rounded-md p-4 text-center">
          <p className="text-xl font-semibold text-primary">{user.conversations_count}</p>
          <p className="text-xs text-muted mt-1">Conversations</p>
        </div>
        <div className="bg-surface border border-border rounded-md p-4 text-center">
          <p className="text-xl font-semibold text-primary">
            {isAnonymous ? "Anonymous" : "Registered"}
          </p>
          <p className="text-xs text-muted mt-1">Account type</p>
        </div>
      </div>

      {isAnonymous ? (
        <div className="bg-accent-soft border border-accent/20 rounded-md p-4 text-sm text-accent">
          Anonymous accounts can&rsquo;t edit their profile. Create an account to customize your
          bio, avatar, and keep your history.
        </div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <TextInput
            label="Avatar URL"
            name="avatar"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="https://…"
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-sm text-secondary">Bio</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              rows={3}
              className="w-full bg-surface border border-border rounded-md px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-accent/60 resize-none"
              placeholder="Tell people a little about yourself…"
            />
          </div>
          {message && <p className="text-sm text-accent">{message}</p>}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button type="submit" disabled={saving} className="self-start">
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </form>
      )}
    </div>
  );
}
