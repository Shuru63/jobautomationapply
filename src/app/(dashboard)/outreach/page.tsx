"use client";

import { useState } from "react";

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

export default function OutreachPage() {
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">HR &amp; Company Outreach Studio</h1>
        <p className="text-sm text-slate-500">
          Verify public recruitment emails and generate JD-tailored emails using your real profile,
          projects, portfolio, GitHub, and LinkedIn links via Groq AI.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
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
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Generated Draft (Review Before Sending)</h2>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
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
