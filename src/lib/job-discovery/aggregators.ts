export type AggregatedJob = {
  title: string;
  company: string;
  location: string;
  isRemote: boolean;
  description: string;
  applyUrl: string | null;
  companyUrl: string | null;
  jobPortal: string;
  sourceLabel: string;
};

const TIMEOUT_MS = 8_000;

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4000);
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
      headers: { "User-Agent": "JobPilotBot/1.0 (+job-discovery)" },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRemotiveJobs(keywords: string[]): Promise<AggregatedJob[]> {
  try {
    const res = await fetchWithTimeout("https://remotive.com/api/remote-jobs?category=software-dev&limit=50");
    if (!res.ok) return [];
    const data = await res.json();
    const jobs: Array<Record<string, unknown>> = Array.isArray(data?.jobs) ? data.jobs : [];
    return jobs
      .filter((j) => {
        const title = String(j.title || "").toLowerCase();
        return keywords.length === 0 || keywords.some((k) => k.length > 2 && title.includes(k));
      })
      .slice(0, 15)
      .map((j) => ({
        title: String(j.title || "Software Engineer"),
        company: String(j.company_name || "Unknown Company"),
        location: String(j.candidate_required_location || "Remote"),
        isRemote: true,
        description: stripTags(String(j.description || "")),
        applyUrl: j.url ? String(j.url) : null,
        companyUrl: null,
        jobPortal: "Remotive",
        sourceLabel: "Remotive Public API",
      }));
  } catch {
    return [];
  }
}

export async function fetchArbeitnowJobs(keywords: string[]): Promise<AggregatedJob[]> {
  try {
    const res = await fetchWithTimeout("https://www.arbeitnow.com/api/job-board-api");
    if (!res.ok) return [];
    const data = await res.json();
    const jobs: Array<Record<string, unknown>> = Array.isArray(data?.data) ? data.data : [];
    return jobs
      .filter((j) => {
        const title = String(j.title || "").toLowerCase();
        return keywords.length === 0 || keywords.some((k) => k.length > 2 && title.includes(k));
      })
      .slice(0, 15)
      .map((j) => ({
        title: String(j.title || "Software Engineer"),
        company: String(j.company_name || "Unknown Company"),
        location: String(j.location || (j.remote ? "Remote" : "Unspecified")),
        isRemote: Boolean(j.remote),
        description: stripTags(String(j.description || "")),
        applyUrl: j.url ? String(j.url) : null,
        companyUrl: null,
        jobPortal: "Arbeitnow",
        sourceLabel: "Arbeitnow Public API",
      }));
  } catch {
    return [];
  }
}

export async function fetchRemoteOKJobs(keywords: string[]): Promise<AggregatedJob[]> {
  try {
    const res = await fetchWithTimeout("https://remoteok.com/api");
    if (!res.ok) return [];
    const data = await res.json();
    const jobs: Array<Record<string, unknown>> = Array.isArray(data)
      ? data.filter((item) => item && typeof item === "object" && "position" in item)
      : [];
    return jobs
      .filter((j) => {
        const title = String(j.position || "").toLowerCase();
        return keywords.length === 0 || keywords.some((k) => k.length > 2 && title.includes(k));
      })
      .slice(0, 15)
      .map((j) => ({
        title: String(j.position || "Software Engineer"),
        company: String(j.company || "Unknown Company"),
        location: String(j.location || "Remote"),
        isRemote: true,
        description: stripTags(String(j.description || "")),
        applyUrl: j.url ? String(j.url) : null,
        companyUrl: null,
        jobPortal: "RemoteOK",
        sourceLabel: "RemoteOK Public API",
      }));
  } catch {
    return [];
  }
}

export async function fetchTheMuseJobs(keywords: string[]): Promise<AggregatedJob[]> {
  try {
    const res = await fetchWithTimeout(
      "https://www.themuse.com/api/public/jobs?category=Software%20Engineering&page=1"
    );
    if (!res.ok) return [];
    const data = await res.json();
    const jobs: Array<Record<string, unknown>> = Array.isArray(data?.results) ? data.results : [];
    return jobs
      .filter((j) => {
        const title = String(j.name || "").toLowerCase();
        return keywords.length === 0 || keywords.some((k) => k.length > 2 && title.includes(k));
      })
      .slice(0, 15)
      .map((j) => {
        const companyObj = j.company as Record<string, unknown> | undefined;
        const locations = Array.isArray(j.locations)
          ? (j.locations as Array<Record<string, unknown>>).map((l) => String(l.name || "")).filter(Boolean)
          : [];
        const refs = j.refs as Record<string, unknown> | undefined;
        const loc = locations[0] || "Remote";
        return {
          title: String(j.name || "Software Engineer"),
          company: String(companyObj?.name || "Unknown Company"),
          location: loc,
          isRemote: loc.toLowerCase().includes("remote") || loc.toLowerCase().includes("flexible"),
          description: stripTags(String(j.contents || "")),
          applyUrl: refs?.landing_page ? String(refs.landing_page) : null,
          companyUrl: null,
          jobPortal: "The Muse",
          sourceLabel: "The Muse Public API",
        };
      });
  } catch {
    return [];
  }
}

export async function fetchAllPublicAggregators(searchTitles: string[]): Promise<AggregatedJob[]> {
  const keywords = Array.from(
    new Set(
      searchTitles
        .flatMap((t) => t.toLowerCase().split(/\s+/))
        .filter((w) => w.length > 2)
    )
  );

  const [remotive, arbeitnow, remoteOk, theMuse] = await Promise.all([
    fetchRemotiveJobs(keywords),
    fetchArbeitnowJobs(keywords),
    fetchRemoteOKJobs(keywords),
    fetchTheMuseJobs(keywords),
  ]);

  return [...remotive, ...arbeitnow, ...remoteOk, ...theMuse];
}
