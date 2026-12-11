import "server-only";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{ filename: string; content: string; contentType: string }>;
};

interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}***@${domain}`;
}

class ConsoleEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    const links = message.text.match(/https?:\/\/\S+/g) ?? [];
    console.warn(
      `[email] "${message.subject}" → ${maskEmail(message.to)}${links.length ? `\n  ${links.join("\n  ")}` : ""}`,
    );
  }
}

let sender: EmailSender | undefined;

function emailSender(): EmailSender {
  if (sender) return sender;
  sender = new ConsoleEmailSender();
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
