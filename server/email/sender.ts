import "server-only";
import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{ filename: string; content: string; contentType: string }>;
};

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

export class ConsoleEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    const links = message.text.match(/https?:\/\/\S+/g) ?? [];
    console.warn(
      `[email] "${message.subject}" → ${maskEmail(message.to)}${links.length ? `\n  ${links.join("\n  ")}` : ""}`,
    );
  }
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const response = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        attachments: message.attachments?.map((attachment) => ({
          filename: attachment.filename,
          content: Buffer.from(attachment.content, "utf8").toString("base64"),
          content_type: attachment.contentType,
        })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Resend responded with HTTP ${response.status}`);
    }
  }
}

let sender: EmailSender | undefined;

export function emailSender(): EmailSender {
  if (sender) return sender;
  const { RESEND_API_KEY, EMAIL_FROM } = env();
  sender = RESEND_API_KEY
    ? new ResendEmailSender(RESEND_API_KEY, EMAIL_FROM ?? "Slotly <onboarding@resend.dev>")
    : new ConsoleEmailSender();
  return sender;
}

export async function sendEmailSafely(message: EmailMessage): Promise<boolean> {
  try {
    await emailSender().send(message);
    return true;
  } catch (error) {
    console.error("[email] delivery failed:", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
