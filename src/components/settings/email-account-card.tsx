"use client";

import { useEffect, useState } from "react";

type ConnectedAccount = {
  id: string;
  provider: string;
  fromEmail: string;
  fromName: string | null;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  isVerified: boolean;
};

export function EmailAccountCard() {
  const [account, setAccount] = useState<ConnectedAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");

  async function loadAccount() {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/email-account");
      const data = await res.json();
      if (res.ok && data.connected && data.account) {
        setAccount(data.account);
        setFromEmail(data.account.fromEmail || "");
        setFromName(data.account.fromName || "");
        setSmtpHost(data.account.smtpHost || "smtp.gmail.com");
        setSmtpPort(String(data.account.smtpPort || 587));
        setSmtpUser(data.account.smtpUser || "");
      } else {
        setAccount(null);
      }
    } catch {
      setError("Failed to load email account settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/settings/email-account");
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.connected && data.account) {
          setAccount(data.account);
          setFromEmail(data.account.fromEmail || "");
          setFromName(data.account.fromName || "");
          setSmtpHost(data.account.smtpHost || "smtp.gmail.com");
          setSmtpPort(String(data.account.smtpPort || 587));
          setSmtpUser(data.account.smtpUser || "");
        } else {
          setAccount(null);
        }
      } catch {
        if (active) setError("Failed to load email account settings.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/email-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromEmail,
          fromName,
          smtpHost,
          smtpPort: Number.parseInt(smtpPort, 10) || 587,
          smtpUser,
          smtpPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save email account.");
      } else {
        setSmtpPassword("");
        setMessage("Email account saved securely (AES-256-GCM encrypted).");
        await loadAccount();
      }
    } catch {
      setError("Network error while saving email account.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/email-account", { method: "DELETE" });
      if (res.ok) {
        setAccount(null);
        setFromEmail("");
        setSmtpUser("");
        setSmtpPassword("");
        setMessage("Email account disconnected and credentials deleted.");
      } else {
        setError("Failed to disconnect email account.");
      }
    } catch {
      setError("Network error while disconnecting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Your Outreach Email Account</h2>
          <p className="text-sm text-slate-500">
            Emails are sent from your own address. Passwords are encrypted with AES-256-GCM.
          </p>
        </div>
        {account && (
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={saving}
            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Disconnect
          </button>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading email settings...</p>
      ) : (
        <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input
            type="email"
            required
            placeholder="Your email (e.g. you@gmail.com)"
            value={fromEmail}
            onChange={(e) => setFromEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Display name"
            value={fromName}
            onChange={(e) => setFromName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="SMTP Host (e.g. smtp.gmail.com)"
            value={smtpHost}
            onChange={(e) => setSmtpHost(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            required
            placeholder="SMTP Port (587)"
            value={smtpPort}
            onChange={(e) => setSmtpPort(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="SMTP Username"
            value={smtpUser}
            onChange={(e) => setSmtpUser(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            placeholder="SMTP / App Password"
            value={smtpPassword}
            onChange={(e) => setSmtpPassword(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="sm:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : account ? "Update Email Account" : "Connect Email Account"}
            </button>
            {message && <span className="text-sm text-emerald-600">{message}</span>}
            {error && <span className="text-sm text-red-600">{error}</span>}
          </div>
        </form>
      )}
    </div>
  );
}
