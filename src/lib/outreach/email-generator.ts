import { routeAIJSON } from "@/lib/ai/router";

export type OutreachProfileInput = {
  fullName: string;
  email: string;
  phone?: string | null;
  headline?: string | null;
  summary?: string | null;
  skills: string[];
  projects: Array<{ name: string; description?: string | null; url?: string | null; repositoryUrl?: string | null }>;
  portfolioUrl?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  websiteUrl?: string | null;
};

export type OutreachCompanyInput = {
  companyName: string;
  roleTitle: string;
  jobDescription?: string | null;
  companyDescription?: string | null;
  recipientEmail: string;
  sourceUrl?: string | null;
};

export type GeneratedOutreachEmail = {
  subject: string;
  bodyText: string;
  bodyHtml: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
};

export async function generateOutreachEmail(
  profile: OutreachProfileInput,
  company: OutreachCompanyInput
): Promise<GeneratedOutreachEmail> {
  const systemPrompt = `You are a professional career outreach writer.
Analyze the job description and generate a concise, honest, personalized job application email strictly from the verified candidate profile and company details provided.

STRICT RULES:
- Tailor the email directly to the skills and requirements mentioned in the job description (if provided).
- Do NOT invent years of experience, employment history, certifications, client names, or achievements.
- Do NOT invent portfolio, GitHub, LinkedIn, website, or project URLs. Include EVERY verified URL provided in the candidate profile and relevant projects.
- Keep the tone professional, clear, and concise (under 240 words).
- Explicitly mention that the updated resume PDF is attached.
- Respond with JSON containing exact keys: "subject", "bodyText".`;

  const userMessage = JSON.stringify({
    candidate: {
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone || undefined,
      headline: profile.headline || undefined,
      summary: profile.summary || undefined,
      skills: profile.skills.slice(0, 20),
      projects: profile.projects.slice(0, 5),
      portfolioUrl: profile.portfolioUrl || undefined,
      githubUrl: profile.githubUrl || undefined,
      linkedinUrl: profile.linkedinUrl || undefined,
      websiteUrl: profile.websiteUrl || undefined,
    },
    target: {
      companyName: company.companyName,
      roleTitle: company.roleTitle,
      jobDescription: company.jobDescription || undefined,
      companyDescription: company.companyDescription || undefined,
      recipientEmail: company.recipientEmail,
    },
  });

  const result = await routeAIJSON<{ subject: string; bodyText: string }>(
    "email_generation",
    systemPrompt,
    userMessage,
    { temperature: 0.3, maxTokens: 1200 }
  );

  const subject = result.data.subject?.trim() || `Application for ${company.roleTitle} – ${profile.fullName}`;
  const bodyText = result.data.bodyText?.trim() || "";
  const escaped = bodyText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");

  return {
    subject,
    bodyText,
    bodyHtml: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">${escaped}</div>`,
    provider: result.provider,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
  };
}
