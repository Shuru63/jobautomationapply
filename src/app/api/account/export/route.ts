import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import {
  users,
  candidateProfiles,
  experiences,
  education,
  skills,
  projects,
  certifications,
  languages,
  resumes,
  coverLetters,
  applications,
  interviews,
  outreachContacts,
  outreachCampaigns,
  outreachDrafts,
  suppressionContacts,
  userEmailAccounts,
} from "@/db/schema";
import { eq, inArray } from "drizzle-orm";

export async function GET() {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRow = await db.query.users.findFirst({
      where: eq(users.id, authUser.id),
      columns: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const profileId = authUser.profileId;
    if (!profileId) {
      return NextResponse.json(
        { exportedAt: new Date().toISOString(), user: userRow },
        {
          headers: {
            "Content-Disposition": `attachment; filename="jobpilot-data-export.json"`,
          },
        }
      );
    }

    const [
      profile,
      userExperiences,
      userEducation,
      userSkills,
      userProjects,
      userCertifications,
      userLanguages,
      userResumes,
      userCoverLetters,
      userApplications,
      userContacts,
      userCampaigns,
      userDrafts,
      userSuppressions,
      emailAccount,
    ] = await Promise.all([
      db.query.candidateProfiles.findFirst({ where: eq(candidateProfiles.id, profileId) }),
      db.query.experiences.findMany({ where: eq(experiences.candidateId, profileId) }),
      db.query.education.findMany({ where: eq(education.candidateId, profileId) }),
      db.query.skills.findMany({ where: eq(skills.candidateId, profileId) }),
      db.query.projects.findMany({ where: eq(projects.candidateId, profileId) }),
      db.query.certifications.findMany({ where: eq(certifications.candidateId, profileId) }),
      db.query.languages.findMany({ where: eq(languages.candidateId, profileId) }),
      db.query.resumes.findMany({ where: eq(resumes.candidateId, profileId) }),
      db.query.coverLetters.findMany({ where: eq(coverLetters.candidateId, profileId) }),
      db.query.applications.findMany({ where: eq(applications.candidateId, profileId) }),
      db.query.outreachContacts.findMany({ where: eq(outreachContacts.candidateId, profileId) }),
      db.query.outreachCampaigns.findMany({ where: eq(outreachCampaigns.candidateId, profileId) }),
      db.query.outreachDrafts.findMany({ where: eq(outreachDrafts.candidateId, profileId) }),
      db.query.suppressionContacts.findMany({ where: eq(suppressionContacts.candidateId, profileId) }),
      db.query.userEmailAccounts.findFirst({
        where: eq(userEmailAccounts.candidateId, profileId),
        columns: {
          id: true,
          provider: true,
          fromEmail: true,
          fromName: true,
          smtpHost: true,
          smtpPort: true,
          isVerified: true,
          createdAt: true,
        },
      }),
    ]);

    const appIds = userApplications.map((a) => a.id);
    const userInterviews =
      appIds.length > 0
        ? await db.query.interviews.findMany({ where: inArray(interviews.applicationId, appIds) })
        : [];

    const payload = {
      exportedAt: new Date().toISOString(),
      user: userRow,
      profile,
      experiences: userExperiences,
      education: userEducation,
      skills: userSkills,
      projects: userProjects,
      certifications: userCertifications,
      languages: userLanguages,
      resumes: userResumes,
      coverLetters: userCoverLetters,
      applications: userApplications,
      interviews: userInterviews,
      outreach: {
        contacts: userContacts,
        campaigns: userCampaigns,
        drafts: userDrafts,
        suppressions: userSuppressions,
      },
      connectedEmailAccount: emailAccount || null,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="jobpilot-data-export.json"`,
      },
    });
  } catch (error) {
    console.error("[GET /api/account/export] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
