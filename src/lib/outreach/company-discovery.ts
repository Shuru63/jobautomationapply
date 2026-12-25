import dns from "node:dns/promises";
import { db } from "@/db";
import { outreachContacts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { extractPublicContactsFromHtml } from "./contact-extractor";
import { verifyEmailAddress } from "./email-verifier";

const MAX_RESPONSE_BYTES = 1_000_000; // 1 MB safety cap
const FETCH_TIMEOUT_MS = 5_000;

export function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80")) {
    return true;
  }
  const parts = normalized.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http/https URLs are allowed");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || isPrivateIp(host)) {
    throw new Error("Blocked private or local host (SSRF protection)");
  }
  const records = await dns.lookup(host, { all: true });
  if (records.some((r) => isPrivateIp(r.address))) {
    throw new Error("Blocked URL resolving to private IP (SSRF protection)");
  }
  return parsed;
}

export function classifyContactEmail(email: string): string {
  const local = email.split("@")[0]?.toLowerCase() || "";
  if (local === "hr" || local.startsWith("hr.") || local.startsWith("hr-")) return "hr";
  if (local.includes("talent")) return "talent_acquisition";
  if (local.includes("recruit")) return "recruitment";
  if (local.includes("career") || local.includes("job") || local.includes("hiring")) return "careers";
  return "general";
}

const CONTACT_PRIORITY: Record<string, number> = {
  hr: 1,
  talent_acquisition: 2,
  recruitment: 3,
  careers: 4,
  general: 8,
};

function getCandidateUrls(baseUrl: URL): string[] {
  const origin = baseUrl.origin;
  return Array.from(
    new Set([
      baseUrl.toString(),
      `${origin}/careers`,
      `${origin}/contact`,
      `${origin}/about`,
    ])
  );
}

async function fetchHunterDomainEmails(
  domain: string
): Promise<Array<{ email: string; contactType: string; confidenceScore: number; sourceUrl: string }>> {
  const apiKey = process.env.HUNTER_API_KEY;
  if (!apiKey) return [];
  try {
    const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (!res.ok) return [];
      const data = await res.json();
      const emails: Array<Record<string, unknown>> = Array.isArray(data?.data?.emails)
        ? data.data.emails
        : [];
      return emails
        .map((e) => {
          const email = String(e.value || "").trim().toLowerCase();
          if (!email) return null;
          return {
            email,
            contactType: classifyContactEmail(email),
            confidenceScore: typeof e.confidence === "number" ? e.confidence : 70,
            sourceUrl: `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 10);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return [];
  }
}

export type DiscoveryResult = {
  companyId: string;
  companyName: string;
  sourceUrl: string | null;
  emailsFound: number;
  contactsSaved: number;
  phonesFound: number;
  error?: string;
};

export async function discoverCompanyContacts(params: {
  candidateId: string;
  companyId: string;
  companyName: string;
  websiteUrl?: string | null;
}): Promise<DiscoveryResult> {
  const { candidateId, companyId, companyName, websiteUrl } = params;
  if (!websiteUrl) {
    return { companyId, companyName, sourceUrl: null, emailsFound: 0, contactsSaved: 0, phonesFound: 0 };
  }

  try {
    const safeUrl = await assertSafePublicUrl(websiteUrl);
    const urlsToScan = getCandidateUrls(safeUrl);

    const foundMap = new Map<string, { email: string; sourceUrl: string; phone: string | null; contactType: string }>();
    let totalPhones = 0;

    for (const targetUrl of urlsToScan) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(targetUrl, {
          method: "GET",
          redirect: "manual",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            "User-Agent": "JobPilotBot/1.0 (+public-contact-discovery)",
            Accept: "text/html",
          },
        });
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("text/html")) continue;

        const html = (await res.text()).slice(0, MAX_RESPONSE_BYTES);
        const extracted = extractPublicContactsFromHtml(html, targetUrl);
        totalPhones += extracted.phones.length;
        const primaryPhone = extracted.phones[0] || null;

        for (const email of extracted.emails) {
          if (!foundMap.has(email)) {
            foundMap.set(email, {
              email,
              sourceUrl: targetUrl,
              phone: primaryPhone,
              contactType: classifyContactEmail(email),
            });
          }
        }
      } catch {
        continue;
      } finally {
        clearTimeout(timer);
      }
    }

    // Optional enrichment via Hunter.io if HUNTER_API_KEY is configured
    const domain = safeUrl.hostname.replace(/^www\./, "");
    const hunterEmails = await fetchHunterDomainEmails(domain);
    for (const h of hunterEmails) {
      if (!foundMap.has(h.email)) {
        foundMap.set(h.email, {
          email: h.email,
          sourceUrl: h.sourceUrl,
          phone: null,
          contactType: h.contactType,
        });
      }
    }

    const prioritized = Array.from(foundMap.values()).sort(
      (a, b) => (CONTACT_PRIORITY[a.contactType] ?? 9) - (CONTACT_PRIORITY[b.contactType] ?? 9)
    );

    let contactsSaved = 0;

    for (const item of prioritized.slice(0, 10)) {
      const existing = await db.query.outreachContacts.findFirst({
        where: and(
          eq(outreachContacts.candidateId, candidateId),
          eq(outreachContacts.email, item.email)
        ),
      });
      if (existing) continue;

      const verification = await verifyEmailAddress(item.email, { publiclyListed: true });
      await db.insert(outreachContacts).values({
        candidateId,
        companyId,
        companyName,
        contactType: item.contactType,
        email: item.email,
        phone: item.phone,
        sourceUrl: item.sourceUrl,
        verificationStatus: verification.status,
        verificationMethod: verification.method,
        confidenceScore: verification.confidenceScore,
        lastCheckedAt: new Date(verification.checkedAt),
      });
      contactsSaved += 1;
    }

    return {
      companyId,
      companyName,
      sourceUrl: safeUrl.toString(),
      emailsFound: prioritized.length,
      contactsSaved,
      phonesFound: totalPhones,
    };
  } catch (err) {
    return {
      companyId,
      companyName,
      sourceUrl: websiteUrl,
      emailsFound: 0,
      contactsSaved: 0,
      phonesFound: 0,
      error: err instanceof Error ? err.message : "Contact discovery failed",
    };
  }
}
