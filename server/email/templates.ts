import "server-only";
import { type EmailMessage } from "./sender";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(
  title: string,
  paragraphs: string[],
  action?: { label: string; url: string },
): string {
  const body = paragraphs
    .map((text) => `<p style="margin:0 0 16px;line-height:22px">${escapeHtml(text)}</p>`)
    .join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="pl"><body style="margin:0;background:#f8fafc;font-family:Inter,Arial,sans-serif;color:#0f172a"><div style="max-width:560px;margin:0 auto;padding:32px 16px"><div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px"><p style="margin:0 0 24px;font-weight:700;font-size:18px">Slotly</p><h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>${body}${button}</div><p style="color:#64748b;font-size:12px;text-align:center;margin-top:16px">Wiadomość wysłana automatycznie przez Slotly.</p></div></body></html>`;
}

function textVersion(
  title: string,
  paragraphs: string[],
  action?: { label: string; url: string },
): string {
  return [title, "", ...paragraphs, ...(action ? ["", `${action.label}: ${action.url}`] : [])].join(
    "\n",
  );
}

export function passwordResetEmail(to: string, resetUrl: string): EmailMessage {
  const title = "Ustaw nowe hasło";
  const paragraphs = [
    "Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta Slotly.",
    "Link jest ważny przez 1 godzinę i można go użyć tylko raz. Jeśli to nie Ty, zignoruj tę wiadomość.",
  ];
  const action = { label: "Ustaw nowe hasło", url: resetUrl };
  return {
    to,
    subject: "Slotly — reset hasła",
    text: textVersion(title, paragraphs, action),
    html: layout(title, paragraphs, action),
  };
}

export type BookingEmailDetails = {
  to: string;
  inviteeName: string;
  hostName: string;
  title: string;
  whenLabel: string;
  locationLabel: string;
  rescheduleUrl?: string;
  cancelUrl?: string;
  ics?: string;
  reason?: string | null;
};

function bookingLinks(details: BookingEmailDetails): string[] {
  return [
    details.rescheduleUrl ? `Przełóż spotkanie: ${details.rescheduleUrl}` : "",
    details.cancelUrl ? `Anuluj spotkanie: ${details.cancelUrl}` : "",
  ].filter(Boolean);
}

function withIcs(details: BookingEmailDetails): Pick<EmailMessage, "attachments"> {
  return details.ics
    ? {
        attachments: [
          { filename: "spotkanie.ics", content: details.ics, contentType: "text/calendar" },
        ],
      }
    : {};
}

export function bookingConfirmedEmail(
  details: BookingEmailDetails,
  pending: boolean,
): EmailMessage {
  const title = pending ? "Rezerwacja czeka na potwierdzenie" : "Rezerwacja potwierdzona";
  const paragraphs = [
    `Cześć ${details.inviteeName}!`,
    pending
      ? `${details.hostName} potwierdzi spotkanie „${details.title}” wkrótce. Damy znać, gdy to nastąpi.`
      : `Twoje spotkanie „${details.title}” z ${details.hostName} jest potwierdzone.`,
    `Termin: ${details.whenLabel}`,
    `Miejsce: ${details.locationLabel}`,
    ...bookingLinks(details),
  ];
  return {
    to: details.to,
    subject: `Slotly — ${title.toLowerCase()}: ${details.title}`,
    text: textVersion(title, paragraphs),
    html: layout(title, paragraphs),
    ...withIcs(details),
  };
}

export function bookingRescheduledEmail(details: BookingEmailDetails): EmailMessage {
  const title = "Spotkanie zostało przełożone";
  const paragraphs = [
    `Cześć ${details.inviteeName}!`,
    `Spotkanie „${details.title}” z ${details.hostName} ma nowy termin.`,
    `Nowy termin: ${details.whenLabel}`,
    `Miejsce: ${details.locationLabel}`,
    ...bookingLinks(details),
  ];
  return {
    to: details.to,
    subject: `Slotly — nowy termin: ${details.title}`,
    text: textVersion(title, paragraphs),
    html: layout(title, paragraphs),
    ...withIcs(details),
  };
}

export function bookingCancelledEmail(details: BookingEmailDetails): EmailMessage {
  const title = "Spotkanie zostało anulowane";
  const paragraphs = [
    `Cześć ${details.inviteeName}!`,
    `Spotkanie „${details.title}” z ${details.hostName} (${details.whenLabel}) zostało anulowane.`,
    ...(details.reason ? [`Powód: ${details.reason}`] : []),
  ];
  return {
    to: details.to,
    subject: `Slotly — anulowano: ${details.title}`,
    text: textVersion(title, paragraphs),
    html: layout(title, paragraphs),
  };
}

export function bookingDeclinedEmail(details: BookingEmailDetails): EmailMessage {
  const title = "Rezerwacja nie została potwierdzona";
  const paragraphs = [
    `Cześć ${details.inviteeName}!`,
    `${details.hostName} nie może potwierdzić spotkania „${details.title}” (${details.whenLabel}).`,
    ...(details.reason ? [`Powód: ${details.reason}`] : []),
    "Możesz wybrać inny termin na stronie rezerwacji.",
  ];
  return {
    to: details.to,
    subject: `Slotly — rezerwacja odrzucona: ${details.title}`,
    text: textVersion(title, paragraphs),
    html: layout(title, paragraphs),
  };
}
