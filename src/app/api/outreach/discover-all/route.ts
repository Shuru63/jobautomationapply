import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { isNotNull, or } from "drizzle-orm";
import { discoverCompanyContacts } from "@/lib/outreach/company-discovery";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Load all discovered companies with a website or careers URL
    const allCompanies = await db.query.companies.findMany({
      where: or(isNotNull(companies.websiteUrl), isNotNull(companies.careersUrl)),
      limit: 50,
    });

    let contactsSaved = 0;
    let emailsFound = 0;
    const scanned: Array<{
      companyName: string;
      contactsSaved: number;
      emailsFound: number;
      error?: string;
    }> = [];

    for (const company of allCompanies) {
      const targetUrl = company.careersUrl || company.websiteUrl;
      if (!targetUrl) continue;

      const result = await discoverCompanyContacts({
        candidateId: user.profileId,
        companyId: company.id,
        companyName: company.name,
        websiteUrl: targetUrl,
      });

      contactsSaved += result.contactsSaved;
      emailsFound += result.emailsFound;
      scanned.push({
        companyName: company.name,
        contactsSaved: result.contactsSaved,
        emailsFound: result.emailsFound,
        error: result.error,
      });
    }

    return NextResponse.json({
      success: true,
      companiesScanned: scanned.length,
      emailsFound,
      contactsSaved,
      results: scanned,
    });
  } catch (error) {
    console.error("[POST /api/outreach/discover-all] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
