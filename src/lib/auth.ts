import { db } from "@/db";
import { users, candidateProfiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

const COOKIE_NAME = "job-agent-token";
const AUTH_CACHE_TTL_MS = 60_000;
const authUserCache = new Map<string, { user: AuthUser; expiresAt: number }>();

export function invalidateUserCache(userId: string): void {
  authUserCache.delete(userId);
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be set (min 16 chars) in production.");
  }
  return "dev-only-insecure-secret-change-me";
}

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  profileId: string | null;
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(userId: string): string {
  return jwt.sign({ userId }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    return jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    }) as { userId: string };
  } catch {
    return null;
  }
}

export async function setAuthCookie(userId: string) {
  const token = generateToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60, // 7 days
    path: "/",
  });
}

export async function removeAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const cached = authUserCache.get(payload.userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  // Parallel lookup avoids two sequential cross-region round-trips
  const [user, profile] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, payload.userId) }),
    db.query.candidateProfiles.findFirst({ where: eq(candidateProfiles.userId, payload.userId) }),
  ]);

  if (!user || !user.isActive) {
    authUserCache.delete(payload.userId);
    return null;
  }

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    profileId: profile?.id ?? null,
  };

  authUserCache.set(payload.userId, {
    user: authUser,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });

  return authUser;
}

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function registerUser(
  email: string,
  password: string,
  fullName: string
): Promise<AuthUser> {
  const existing = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase().trim()),
  });

  if (existing) {
    throw new Error("An account with this email already exists");
  }

  const passwordHash = await hashPassword(password);
  const userId = crypto.randomUUID();

  await db.insert(users).values({
    id: userId,
    email: email.toLowerCase().trim(),
    passwordHash,
    fullName: fullName.trim(),
  });

  // Create empty profile
  const profileId = crypto.randomUUID();
  await db.insert(candidateProfiles).values({
    id: profileId,
    userId,
  });

  await setAuthCookie(userId);

  return {
    id: userId,
    email: email.toLowerCase().trim(),
    fullName: fullName.trim(),
    role: "candidate",
    profileId,
  };
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthUser> {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase().trim()),
  });

  if (!user) {
    throw new Error("Invalid email or password");
  }

  if (!user.isActive) {
    throw new Error("Account is disabled");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new Error("Invalid email or password");
  }

  // Update last login
  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  const profile = await db.query.candidateProfiles.findFirst({
    where: eq(candidateProfiles.userId, user.id),
  });

  await setAuthCookie(user.id);

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    profileId: profile?.id ?? null,
  };
}