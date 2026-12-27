import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";

import { env } from "../../config/env";
import { logger } from "../../config/logger";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Notification abstraction required by PRD §5.1 and §11. */
export interface EmailService {
  send(message: EmailMessage): Promise<void>;
}

/**
 * Development transport: writes each message to a file under MAIL_DIR so links
 * and tokens never appear in application logs. The directory is git-ignored.
 */
class FileEmailTransport implements EmailService {
  constructor(private readonly mailDir: string) {}

  async send(message: EmailMessage): Promise<void> {
    const directory = path.resolve(process.cwd(), this.mailDir);
    await mkdir(directory, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const safeRecipient = message.to.replace(/[^a-zA-Z0-9@._-]/g, "_");
    const fileName = `${timestamp}-${safeRecipient}.txt`;
    const body = [
      `To: ${message.to}`,
      `Subject: ${message.subject}`,
      "",
      message.text,
      "",
    ].join("\n");

    await writeFile(path.join(directory, fileName), body, "utf8");
    logger.info({ mailFile: fileName }, "Email written to the development mailbox");
  }
}

/** SMTP transport used when SMTP_HOST is configured (PRD §5.3). */
class SmtpEmailTransport implements EmailService {
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: (env.SMTP_PORT ?? 587) === 465,
      auth:
        env.SMTP_USER !== undefined && env.SMTP_PASSWORD !== undefined
          ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
          : undefined,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: env.SMTP_FROM ?? "CloudVault <no-reply@cloudvault.local>",
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

/** Resend transport used when RESEND_API_KEY is configured. */
class ResendEmailTransport implements EmailService {
  private readonly client: Resend;
  private readonly from: string;

  constructor(apiKey: string) {
    this.client = new Resend(apiKey);
    this.from = env.SMTP_FROM ?? "CloudVault <onboarding@resend.dev>";
  }

  async send(message: EmailMessage): Promise<void> {
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });

    if (error !== null && error !== undefined) {
      throw new Error(error.message);
    }

    logger.info({ id: data?.id }, "Email sent via Resend");
  }
}

export function createEmailService(): EmailService {
  if (env.RESEND_API_KEY !== undefined && env.RESEND_API_KEY !== "") {
    return new ResendEmailTransport(env.RESEND_API_KEY);
  }

  if (env.SMTP_HOST !== undefined && env.SMTP_HOST !== "") {
    return new SmtpEmailTransport();
  }

  if (env.isProduction) {
    throw new Error(
      "RESEND_API_KEY or SMTP_HOST must be configured in production; file mailboxes are development only",
    );
  }

  return new FileEmailTransport(env.MAIL_DIR);
}

export const emailService: EmailService = createEmailService();
