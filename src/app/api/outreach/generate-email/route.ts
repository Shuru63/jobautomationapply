import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { candidateProfiles, skills, projects } from "@/db/schema";
import { eq } from "drizzle-orm";
import { generateOutreachEmail } from "@/lib/outreach/email-generator";
import { z } from "zod";

const generateSchema = z.object({
  companyName: z.string().min(1).max(255),
  roleTitle: z.string().min(1).max(255),
  recipientEmail: z.string().email(),
  jobDescription: z.string().max(10000).optional(),
  companyDescription: z.string().max(2000).optional(),
  sourceUrl: z.string().url().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.profileId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const [profile, userSkills, userProjects] = await Promise.all([
      db.query.candidateProfiles.findFirst({ where: eq(candidateProfiles.id, user.profileId) }),
      db.query.skills.findMany({ where: eq(skills.candidateId, user.profileId) }),
      db.query.projects.findMany({ where: eq(projects.candidateId, user.profileId) }),
    ]);

    if (!profile) {
      return NextResponse.json({ error: "Candidate profile not found" }, { status: 404 });
    }

    const draft = await generateOutreachEmail(
      {
        fullName: user.fullName,
        email: user.email,
        phone: profile.phone,
        headline: profile.headline,
        summary: profile.professionalSummary,
        skills: userSkills.map((s) => s.name),
        projects: userProjects.map((p) => ({
          name: p.name,
          description: p.description,
          url: p.url,
          repositoryUrl: p.repositoryUrl,
        })),
        portfolioUrl: profile.portfolioUrl,
        githubUrl: profile.githubUrl,
        linkedinUrl: profile.linkedinUrl,
        websiteUrl: profile.websiteUrl,
      },
      {
        companyName: parsed.data.companyName,
        roleTitle: parsed.data.roleTitle,
        recipientEmail: parsed.data.recipientEmail,
        jobDescription: parsed.data.jobDescription,
        companyDescription: parsed.data.companyDescription,
        sourceUrl: parsed.data.sourceUrl,
      }
    );

    return NextResponse.json({
      draft,
      approvalRequired: true,
      recipientEmail: parsed.data.recipientEmail,
      sourceUrl: parsed.data.sourceUrl || null,
    });
  } catch (error) {
    console.error("[POST /api/outreach/generate-email] Error:", error);
    return NextResponse.json({ error: "Failed to generate email draft" }, { status: 500 });
  }
}
