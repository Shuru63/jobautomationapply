import Link from "next/link";

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-slate-800">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Privacy Policy</h1>
      <p className="mt-2 text-sm text-slate-500">Last updated: December 2026</p>

      <section className="mt-8 space-y-6 text-sm leading-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">1. Information We Collect</h2>
          <p>
            JobPilot AI collects only the information you provide: account details (name, email),
            professional profile data (experience, skills, education, projects, portfolio/GitHub/LinkedIn URLs),
            uploaded resumes, job application records, and optional connected email account settings.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">2. How We Use Your Data</h2>
          <p>
            Your data is used strictly to parse your resume, match you with relevant jobs, generate
            tailored resumes/cover letters/outreach emails via Groq AI, and send approved emails
            from your own connected email account. We do not sell your personal data.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">3. Security of Third-Party Credentials</h2>
          <p>
            Passwords are hashed using bcrypt. Connected SMTP passwords and OAuth tokens are encrypted
            at rest using AES-256-GCM and are never returned to the browser.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">4. Your Rights (DPDP Act &amp; GDPR)</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong>Export your data:</strong> Download a full JSON copy via <code>GET /api/account/export</code>.</li>
            <li><strong>Disconnect email:</strong> Remove stored SMTP/OAuth credentials via <code>DELETE /api/settings/email-account</code>.</li>
            <li><strong>Delete your account:</strong> Permanently delete your account and cascading data via <code>DELETE /api/account</code>.</li>
            <li><strong>Suppression list:</strong> Prevent outreach to opted-out contacts.</li>
          </ul>
        </div>
      </section>

      <div className="mt-10 border-t pt-6 text-sm">
        <Link href="/" className="text-indigo-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
