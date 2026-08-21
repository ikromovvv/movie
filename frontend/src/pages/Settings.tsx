import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/authStore";
import * as authService from "@/services/auth";
import { Button } from "@/components/ui/Button";

function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`w-11 h-6 rounded-full relative transition-colors disabled:opacity-40 ${
        checked ? "bg-accent" : "bg-border"
      }`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface border border-border rounded-lg p-5 flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-primary">{title}</h2>
      {children}
    </div>
  );
}

function Row({ label, description, control }: { label: string; description: string; control: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-primary">{label}</p>
        <p className="text-xs text-muted mt-0.5">{description}</p>
      </div>
      {control}
    </div>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  if (!user) return null;
  const isAnonymous = user.is_anonymous_user;

  const updatePrivacy = async (field: keyof typeof user, value: boolean) => {
    if (isAnonymous) return;
    setSaving(true);
    try {
      const updated = await authService.updateMe({ [field]: value } as any);
      setUser(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 max-w-xl w-full mx-auto px-4 py-8 flex flex-col gap-5">
      <h1 className="text-lg font-semibold text-primary">Settings</h1>

      <Section title="Account">
        <Row
          label="Username"
          description={user.username}
          control={<span className="text-xs text-muted">{isAnonymous ? "Anonymous" : "Registered"}</span>}
        />
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={isAnonymous}
          onClick={() => navigate("/profile")}
        >
          Edit profile
        </Button>
        {isAnonymous && (
          <p className="text-xs text-muted">
            Account actions are disabled for anonymous sessions. Create an account from the sign-up
            page to unlock them.
          </p>
        )}
        <Button variant="danger" size="sm" className="self-start" onClick={() => logout()}>
          Log out
        </Button>
      </Section>

      <Section title="Privacy">
        <Row
          label="Allow anonymous chats"
          description="Let anonymous users match with you."
          control={
            <Toggle
              checked={user.allow_anonymous_chats}
              onChange={(v) => updatePrivacy("allow_anonymous_chats", v)}
              disabled={isAnonymous || saving}
            />
          }
        />
        <Row
          label="Show online status"
          description="Appear in the online users list."
          control={
            <Toggle
              checked={user.show_online_status}
              onChange={(v) => updatePrivacy("show_online_status", v)}
              disabled={isAnonymous || saving}
            />
          }
        />
        <Row
          label="Allow messages from strangers"
          description="Let people you haven't matched with start a chat."
          control={
            <Toggle
              checked={user.allow_messages_from_strangers}
              onChange={(v) => updatePrivacy("allow_messages_from_strangers", v)}
              disabled={isAnonymous || saving}
            />
          }
        />
      </Section>

      <Section title="Notifications">
        <Row
          label="New message alerts"
          description="Notification delivery is not yet wired up in this MVP."
          control={<Toggle checked={true} onChange={() => {}} disabled />}
        />
      </Section>

      <Section title="Appearance">
        <Row
          label="Theme"
          description="Online Kapilka is dark-first only for now."
          control={<span className="text-xs text-muted">Dark</span>}
        />
      </Section>
    </div>
  );
}
