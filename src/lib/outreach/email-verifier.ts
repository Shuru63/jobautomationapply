import dns from "node:dns/promises";

export type EmailVerificationStatus =
  | "publicly_listed"
  | "domain_valid"
  | "syntax_valid"
  | "invalid";

export type EmailVerificationResult = {
  email: string;
  syntaxValid: boolean;
  domainValid: boolean;
  hasMxRecords: boolean;
  mxHosts: string[];
  status: EmailVerificationStatus;
  method: "syntax_and_mx";
  checkedAt: string;
  confidenceScore: number;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmailSyntax(email: string): boolean {
  return EMAIL_REGEX.test(email.trim().toLowerCase());
}

export async function verifyEmailAddress(
  rawEmail: string,
  options?: { publiclyListed?: boolean }
): Promise<EmailVerificationResult> {
  const email = rawEmail.trim().toLowerCase();
  const checkedAt = new Date().toISOString();

  if (!isValidEmailSyntax(email)) {
    return {
      email,
      syntaxValid: false,
      domainValid: false,
      hasMxRecords: false,
      mxHosts: [],
      status: "invalid",
      method: "syntax_and_mx",
      checkedAt,
      confidenceScore: 0,
    };
  }

  const domain = email.split("@")[1];
  let mxHosts: string[] = [];
  let hasMxRecords = false;

  try {
    const records = await dns.resolveMx(domain);
    mxHosts = records
      .sort((a, b) => a.priority - b.priority)
      .map((r) => r.exchange);
    hasMxRecords = mxHosts.length > 0;
  } catch {
    hasMxRecords = false;
  }

  let status: EmailVerificationStatus = "syntax_valid";
  let confidenceScore = 30;

  if (options?.publiclyListed && hasMxRecords) {
    status = "publicly_listed";
    confidenceScore = 85;
  } else if (hasMxRecords) {
    status = "domain_valid";
    confidenceScore = 65;
  }

  return {
    email,
    syntaxValid: true,
    domainValid: hasMxRecords,
    hasMxRecords,
    mxHosts,
    status,
    method: "syntax_and_mx",
    checkedAt,
    confidenceScore,
  };
}
