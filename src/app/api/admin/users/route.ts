import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/db";
import { users, applications, resumes, aiGenerations, automationRuns } from "@/db/schema";
import { desc, ilike, or, count, sql, inArray } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 10;
    const offset = (page - 1) * limit;

    const whereCondition = search
      ? or(
          ilike(users.fullName, `%${search}%`),
          ilike(users.email, `%${search}%`)
        )
      : undefined;

    const allUsers = await db.query.users.findMany({
      where: whereCondition,
      with: { profile: true },
      orderBy: [desc(users.createdAt)],
      limit,
      offset,
    });

    const totalResult = await db.select({ count: count() }).from(users).where(whereCondition);
    const totalUsers = Number(totalResult[0]?.count ?? 0);

    const candidateIds = allUsers
      .map((u) => u.profile?.id)
      .filter((id): id is string => Boolean(id));

    const appCounts = new Map<string, number>();
    const resumeCounts = new Map<string, number>();
    const aiGenCounts = new Map<string, number>();

    if (candidateIds.length > 0) {
      const [appRows, resumeRows, aiRows] = await Promise.all([
        db
          .select({ candidateId: applications.candidateId, count: count() })
          .from(applications)
          .where(inArray(applications.candidateId, candidateIds))
          .groupBy(applications.candidateId),
        db
          .select({ candidateId: resumes.candidateId, count: count() })
          .from(resumes)
          .where(inArray(resumes.candidateId, candidateIds))
          .groupBy(resumes.candidateId),
        db
          .select({ candidateId: aiGenerations.candidateId, count: count() })
          .from(aiGenerations)
          .where(inArray(aiGenerations.candidateId, candidateIds))
          .groupBy(aiGenerations.candidateId),
      ]);

      for (const row of appRows) appCounts.set(row.candidateId, Number(row.count));
      for (const row of resumeRows) resumeCounts.set(row.candidateId, Number(row.count));
      for (const row of aiRows) {
        if (row.candidateId) aiGenCounts.set(row.candidateId, Number(row.count));
      }
    }

    const usersData = allUsers.map((u) => {
      const cid = u.profile?.id;
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        activity: {
          applications: cid ? (appCounts.get(cid) ?? 0) : 0,
          resumes: cid ? (resumeCounts.get(cid) ?? 0) : 0,
          aiGenerations: cid ? (aiGenCounts.get(cid) ?? 0) : 0,
        },
      };
    });

    const [aiStats, workerStats] = await Promise.all([
      db
        .select({
          totalInput: sql<number>`coalesce(sum(input_tokens), 0)`,
          totalOutput: sql<number>`coalesce(sum(output_tokens), 0)`,
        })
        .from(aiGenerations),
      db
        .select({
          status: automationRuns.status,
          count: count(),
        })
        .from(automationRuns)
        .groupBy(automationRuns.status),
    ]);

    return NextResponse.json({
      users: usersData,
      pagination: {
        total: totalUsers,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(totalUsers / limit)),
      },
      telemetry: {
        tokens: {
          input: Number(aiStats[0]?.totalInput ?? 0),
          output: Number(aiStats[0]?.totalOutput ?? 0),
        },
        workers: workerStats,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/users] Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
