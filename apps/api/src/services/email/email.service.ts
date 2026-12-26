import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import nodemailer, { type Transporter } from "nodemailer";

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

export function createEmailService(): EmailService {
  if (env.SMTP_HOST !== undefined && env.SMTP_HOST !== "") {
    return new SmtpEmailTransport();
  }

  if (env.isProduction) {
    throw new Error(
      "SMTP_HOST must be configured in production; file mailboxes are development only",
    );
  }

  return new FileEmailTransport(env.MAIL_DIR);
}

export const emailService: EmailService = createEmailService();
