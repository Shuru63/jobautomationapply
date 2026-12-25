"use client";

import { useEffect, useState } from "react";

type VerifyResult = {
  email: string;
  status: string;
  hasMxRecords: boolean;
  confidenceScore: number;
};

type GeneratedDraft = {
  subject: string;
  bodyText: string;
  provider: string;
};

type DiscoveredContact = {
  id: string;
  companyName: string;
  contactType: string | null;
  email: string;
  phone: string | null;
  sourceUrl: string | null;
  verificationStatus: string;
  confidenceScore: number | null;
  discoveredAt: string;
};

export default function OutreachPage() {
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const [contacts, setContacts] = useState<DiscoveredContact[]>([]);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoverySummary, setDiscoverySummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshContacts() {
    const res = await fetch("/api/outreach/contacts");
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.contacts)) {
      setContacts(data.contacts);
    }
  }

  async function handleDiscoverAll() {
    setError(null);
    setDiscoverySummary(null);
    setDiscovering(true);
    try {
      const res = await fetch("/api/outreach/discover-all", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Auto-discovery failed");
      } else {
        setDiscoverySummary(
          `Scanned ${data.companiesScanned} companies — found ${data.emailsFound} public email(s), saved ${data.contactsSaved} new contact(s).`
        );
        await refreshContacts();
      }
    } catch {
      setError("Network error during auto-discovery.");
    } finally {
      setDiscovering(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/outreach/contacts");
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.contacts)) {
          setContacts(data.contacts);
        }
      } catch {
        // non-blocking
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleVerify() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/outreach/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: recipientEmail,
          sourceUrl: sourceUrl || undefined,
          publiclyListed: Boolean(sourceUrl),
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Verification failed");
      else setVerifyResult(data);
    } catch {
      setError("Network error during email verification.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDraft(null);
    setLoading(true);
    try {
      const res = await fetch("/api/outreach/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          roleTitle,
          recipientEmail,
          jobDescription: jobDescription || undefined,
          sourceUrl: sourceUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Failed to generate email");
      else setDraft(data.draft);
    } catch {
      setError("Network error while generating email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-3 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">HR &amp; Company Outreach Studio</h1>
        <p className="text-sm text-slate-500">
          Review automatically discovered public HR contacts, verify emails (syntax + MX), and
          generate JD-tailored emails using your real profile, projects, portfolio, GitHub, and
          LinkedIn links via Groq AI.
        </p>
      </div>

      {/* Discovered HR Contacts from Pipeline */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Discovered Public HR Contacts ({contacts.length})
          </h2>
          <button
            type="button"
            onClick={handleDiscoverAll}
            disabled={discovering}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {discovering ? "Scanning Companies..." : "Auto-Discover All HR Contacts"}
          </button>
        </div>
        {discoverySummary && (
          <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {discoverySummary}
          </p>
        )}
        {contacts.length === 0 ? (
          <p className="text-sm text-slate-500">
            No contacts discovered yet. Run the Auto-Apply Pipeline to automatically scan matched
            company websites, or enter a public HR email below.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Company</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contacts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-3 font-medium text-slate-900">{c.companyName}</td>
                    <td className="py-2 pr-3 capitalize text-slate-600">
                      {(c.contactType || "general").replace(/_/g, " ")}
                    </td>
                    <td className="py-2 pr-3 text-slate-800">{c.email}</td>
                    <td className="py-2 pr-3 text-slate-600">{c.phone || "—"}</td>
                    <td className="py-2 pr-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {c.verificationStatus} ({c.confidenceScore ?? 0}%)
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      {c.sourceUrl ? (
                        <a
                          href={c.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline"
                        >
                          Source
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCompanyName(c.companyName);
                          setRecipientEmail(c.email);
                          setSourceUrl(c.sourceUrl || "");
                        }}
                        className="rounded border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                      >
                        Use
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Email Verifier + Generator */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            required
            placeholder="Company name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Target role (e.g. Full Stack Developer)"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Public HR / careers email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder="Source URL (official careers page)"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <textarea
          rows={5}
          placeholder="Paste the job description here so Groq tailors your email accurately..."
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleVerify}
            disabled={loading || !recipientEmail}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Verify Email (Syntax + MX)
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? "Working..." : "Generate Tailored Email (Groq)"}
          </button>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        {verifyResult && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <strong>{verifyResult.email}</strong> — Status:{" "}
            <span className="font-semibold">{verifyResult.status}</span> · MX:{" "}
            {verifyResult.hasMxRecords ? "Valid" : "Missing"} · Confidence:{" "}
            {verifyResult.confidenceScore}%
          </div>
        )}
      </form>

      {draft && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Generated Draft (Review Before Sending)
            </h2>
            <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              Provider: {draft.provider}
            </span>
          </div>
          <p className="text-sm">
            <strong>Subject:</strong> {draft.subject}
          </p>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-sans text-sm leading-6 text-slate-800">
            {draft.bodyText}
          </pre>
        </div>
      )}
    </div>
  );
}
