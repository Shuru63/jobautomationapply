import nodemailer from "nodemailer";

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  fromEmail: string;
  fromName?: string | null;
};

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
  smtpConfig?: SmtpConfig;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType?: string;
  }>;
};

export type SendEmailResult = {
  status: "accepted" | "failed";
  providerMessageId: string | null;
  error?: string;
};

function resolveSmtpConfig(custom?: SmtpConfig): SmtpConfig | null {
  if (custom) {
    return custom;
  }
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.SMTP_FROM_EMAIL
  ) {
    return {
      host: process.env.SMTP_HOST,
      port: Number.parseInt(process.env.SMTP_PORT || "587", 10),
      user: process.env.SMTP_USER,
      password: process.env.SMTP_PASSWORD,
      fromEmail: process.env.SMTP_FROM_EMAIL,
    };
  }
  return null;
}

export function isSmtpConfigured(custom?: SmtpConfig): boolean {
  return resolveSmtpConfig(custom) !== null;
}

export async function sendOutreachEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const config = resolveSmtpConfig(input.smtpConfig);
  if (!config) {
    return {
      status: "failed",
      providerMessageId: null,
      error: "No email account connected. Please connect your SMTP/Gmail account in Settings.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.password,
    },
  });

  const fromHeader = config.fromName
    ? `"${config.fromName.replace(/"/g, "")}" <${config.fromEmail}>`
    : config.fromEmail;

  try {
    const info = await transporter.sendMail({
      from: fromHeader,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      attachments: input.attachments,
    });

    // Note: SMTP acceptance is NOT confirmed mailbox delivery.
    return {
      status: "accepted",
      providerMessageId: info.messageId || null,
    };
  } catch (err) {
    return {
      status: "failed",
      providerMessageId: null,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}
