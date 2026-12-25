export type ExtractedPublicContacts = {
  sourceUrl: string;
  emails: string[];
  phones: string[];
  extractedAt: string;
};

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}/g;

const IGNORED_EMAIL_EXTENSIONS = [".png", ".jpg", ".jpeg", ".svg", ".webp", ".gif", ".css", ".js"];

export function extractPublicContactsFromHtml(
  html: string,
  sourceUrl: string
): ExtractedPublicContacts {
  // Strip script/style tags so we don't match code literals
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  const rawEmails = cleaned.match(EMAIL_PATTERN) || [];
  const emails = Array.from(
    new Set(
      rawEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => !IGNORED_EMAIL_EXTENSIONS.some((ext) => e.endsWith(ext)))
    )
  ).slice(0, 25);

  const rawPhones = cleaned.match(PHONE_PATTERN) || [];
  const phones = Array.from(
    new Set(
      rawPhones
        .map((p) => p.trim())
        .filter((p) => {
          const digits = p.replace(/\D/g, "");
          return digits.length >= 10 && digits.length <= 15;
        })
    )
  ).slice(0, 15);

  return {
    sourceUrl,
    emails,
    phones,
    extractedAt: new Date().toISOString(),
  };
}
