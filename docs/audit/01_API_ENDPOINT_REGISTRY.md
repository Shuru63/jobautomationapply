# 01 — API Endpoint Registry

- **Total Route Files:** 55
- **Total HTTP Methods:** 82
- **Auth Coverage Check:** 50/50 protected routes call `getCurrentUser` or `requireAuth` (only public routes `/api/auth/login`, `/api/auth/register`, `/api/health`, `/api/outreach/unsubscribe`, and cookie-clearing `/api/auth/logout` omit it).

| Endpoint | Methods | Route File | Auth | Status |
|---|---|---|---|---|
| `/api/account/export` | GET | `src/app/api/account/export/route.ts` | Required | DISCOVERED |
| `/api/account` | DELETE | `src/app/api/account/route.ts` | Required | DISCOVERED |
| `/api/admin/users/[id]` | PATCH | `src/app/api/admin/users/[id]/route.ts` | Admin | VERIFIED_FIXED |
| `/api/admin/users` | GET | `src/app/api/admin/users/route.ts` | Admin | VERIFIED_FIXED |
| `/api/ai/analyze-job` | POST | `src/app/api/ai/analyze-job/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/ai/answer-question` | POST | `src/app/api/ai/answer-question/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/ai/generate-cover-letter` | POST | `src/app/api/ai/generate-cover-letter/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/ai/generate-resume` | POST | `src/app/api/ai/generate-resume/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/ai/interview-prep` | POST | `src/app/api/ai/interview-prep/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/analytics` | GET | `src/app/api/analytics/route.ts` | Required | DISCOVERED |
| `/api/applications/[id]` | GET, PATCH | `src/app/api/applications/[id]/route.ts` | Required | DISCOVERED |
| `/api/applications` | GET, POST | `src/app/api/applications/route.ts` | Required | DISCOVERED |
| `/api/auth/login` | POST | `src/app/api/auth/login/route.ts` | Public | DISCOVERED |
| `/api/auth/logout` | POST | `src/app/api/auth/logout/route.ts` | Cookie clear | DISCOVERED |
| `/api/auth/me` | GET | `src/app/api/auth/me/route.ts` | Required | DISCOVERED |
| `/api/auth/register` | POST | `src/app/api/auth/register/route.ts` | Public | DISCOVERED |
| `/api/automation/email-monitor` | POST | `src/app/api/automation/email-monitor/route.ts` | Required | VERIFIED_FIXED (Groq) |
| `/api/automation/full-pipeline` | POST, GET | `src/app/api/automation/full-pipeline/route.ts` | Required | DISCOVERED |
| `/api/automation/prepare-application` | POST | `src/app/api/automation/prepare-application/route.ts` | Required | DISCOVERED |
| `/api/automation/runs/[id]` | GET, PATCH | `src/app/api/automation/runs/[id]/route.ts` | Required | DISCOVERED |
| `/api/automation/runs` | GET, POST | `src/app/api/automation/runs/route.ts` | Required | DISCOVERED |
| `/api/automation/stop-pipeline` | POST | `src/app/api/automation/stop-pipeline/route.ts` | Required | VERIFIED_FIXED |
| `/api/automation/submit-application` | POST | `src/app/api/automation/submit-application/route.ts` | Required | DISCOVERED |
| `/api/companies/[id]` | GET, PATCH, DELETE | `src/app/api/companies/[id]/route.ts` | Required | DISCOVERED |
| `/api/companies` | GET, POST | `src/app/api/companies/route.ts` | Required | DISCOVERED |
| `/api/cover-letters` | GET, POST | `src/app/api/cover-letters/route.ts` | Required | DISCOVERED |
| `/api/cv-upload` | POST | `src/app/api/cv-upload/route.ts` | Required | DISCOVERED |
| `/api/dashboard` | GET | `src/app/api/dashboard/route.ts` | Required | DISCOVERED |
| `/api/health` | GET | `src/app/api/health/route.ts` | Public | DISCOVERED |
| `/api/interviews` | GET, POST | `src/app/api/interviews/route.ts` | Required | DISCOVERED |
| `/api/job-sources` | GET, POST | `src/app/api/job-sources/route.ts` | Required | DISCOVERED |
| `/api/jobs/[id]` | GET, PATCH, DELETE | `src/app/api/jobs/[id]/route.ts` | Required | DISCOVERED |
| `/api/jobs` | GET, POST | `src/app/api/jobs/route.ts` | Required | DISCOVERED |
| `/api/outreach/generate-email` | POST | `src/app/api/outreach/generate-email/route.ts` | Required | VERIFIED_FIXED |
| `/api/outreach/send-email` | POST | `src/app/api/outreach/send-email/route.ts` | Required | VERIFIED_FIXED |
| `/api/outreach/unsubscribe` | GET | `src/app/api/outreach/unsubscribe/route.ts` | Public | VERIFIED_FIXED |
| `/api/outreach/verify-email` | POST | `src/app/api/outreach/verify-email/route.ts` | Required | VERIFIED_FIXED |
| `/api/profile/certifications/[id]` | DELETE | `src/app/api/profile/certifications/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/certifications` | GET, POST | `src/app/api/profile/certifications/route.ts` | Required | DISCOVERED |
| `/api/profile/education/[id]` | DELETE | `src/app/api/profile/education/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/education` | GET, POST | `src/app/api/profile/education/route.ts` | Required | DISCOVERED |
| `/api/profile/experiences/[id]` | PUT, DELETE | `src/app/api/profile/experiences/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/experiences` | GET, POST | `src/app/api/profile/experiences/route.ts` | Required | DISCOVERED |
| `/api/profile/languages/[id]` | DELETE | `src/app/api/profile/languages/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/languages` | GET, POST | `src/app/api/profile/languages/route.ts` | Required | DISCOVERED |
| `/api/profile/preferences` | PUT | `src/app/api/profile/preferences/route.ts` | Required | DISCOVERED |
| `/api/profile/projects/[id]` | DELETE | `src/app/api/profile/projects/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/projects` | GET, POST | `src/app/api/profile/projects/route.ts` | Required | DISCOVERED |
| `/api/profile` | GET, PUT | `src/app/api/profile/route.ts` | Required | DISCOVERED |
| `/api/profile/skills/[id]` | DELETE | `src/app/api/profile/skills/[id]/route.ts` | Required | DISCOVERED |
| `/api/profile/skills` | GET, POST | `src/app/api/profile/skills/route.ts` | Required | DISCOVERED |
| `/api/resumes/[id]/export` | GET | `src/app/api/resumes/[id]/export/route.ts` | Required | DISCOVERED |
| `/api/resumes/[id]` | GET, PATCH, DELETE | `src/app/api/resumes/[id]/route.ts` | Required | DISCOVERED |
| `/api/resumes` | GET, POST | `src/app/api/resumes/route.ts` | Required | DISCOVERED |
| `/api/settings/email-account` | GET, POST, DELETE | `src/app/api/settings/email-account/route.ts` | Required | VERIFIED_FIXED |
