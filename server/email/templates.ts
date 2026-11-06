import "server-only";
import { type EmailMessage } from "./sender";

type EmailAction = { label: string; url: string };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(title: string, paragraphs: string[], actions: EmailAction[] = []): string {
  const body = paragraphs
    .map((text) => `<p style="margin:0 0 16px;line-height:22px">${escapeHtml(text)}</p>`)
    .join("");
  const buttons = actions
    .map(
      (action, index) =>
        `<a href="${escapeHtml(action.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;${index === 0 ? "background:#4f46e5;color:#ffffff" : "background:#ffffff;color:#4f46e5;border:1px solid #c7d2fe"}">${escapeHtml(action.label)}</a>`,
    )
    .join("");
  return `<!doctype html><html lang="pl"><body style="margin:0;background:#f8fafc;font-family:Inter,Arial,sans-serif;color:#0f172a"><div style="max-width:560px;margin:0 auto;padding:32px 16px"><div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px"><p style="margin:0 0 24px;font-weight:700;font-size:18px">Slotly</p><h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>${body}${buttons ? `<div style="margin-top:24px">${buttons}</div>` : ""}</div><p style="color:#64748b;font-size:12px;text-align:center;margin-top:16px">Wiadomość wysłana automatycznie przez Slotly.</p></div></body></html>`;
}

function textVersion(title: string, paragraphs: string[], actions: EmailAction[] = []): string {
  return [
    title,
    "",
    ...paragraphs,
    ...(actions.length ? ["", ...actions.map((action) => `${action.label}: ${action.url}`)] : []),
  ].join("\n");
}

function message(
  to: string,
  subject: string,
  title: string,
  paragraphs: string[],
  actions: EmailAction[] = [],
  extra: Pick<EmailMessage, "attachments"> = {},
): EmailMessage {
  return {
    to,
    subject,
    text: textVersion(title, paragraphs, actions),
    html: layout(title, paragraphs, actions),
    ...extra,
  };
}

export function passwordResetEmail(to: string, resetUrl: string): EmailMessage {
  return message(
    to,
    "Slotly — reset hasła",
    "Ustaw nowe hasło",
    [
      "Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta Slotly.",
      "Link jest ważny przez 1 godzinę i można go użyć tylko raz. Jeśli to nie Ty, zignoruj tę wiadomość.",
    ],
    [{ label: "Ustaw nowe hasło", url: resetUrl }],
  );
}

export type BookingEmailDetails = {
  to: string;
  inviteeName: string;
  hostName: string;
  title: string;
  whenLabel: string;
  locationLabel: string;
  manageUrl?: string;
  cancelUrl?: string;
  dashboardUrl?: string;
  ics?: string;
  reason?: string | null;
};

function inviteeActions(details: BookingEmailDetails): EmailAction[] {
  return [
    ...(details.manageUrl ? [{ label: "Przełóż spotkanie", url: details.manageUrl }] : []),
    ...(details.cancelUrl ? [{ label: "Anuluj spotkanie", url: details.cancelUrl }] : []),
  ];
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
  return message(
    details.to,
    `Slotly — ${title.toLowerCase()}: ${details.title}`,
    title,
    [
      `Cześć ${details.inviteeName}!`,
      pending
        ? `${details.hostName} potwierdzi spotkanie „${details.title}” wkrótce. Termin jest dla Ciebie zarezerwowany — damy znać, gdy zostanie potwierdzony.`
        : `Twoje spotkanie „${details.title}” z ${details.hostName} jest potwierdzone.`,
      `Termin: ${details.whenLabel}`,
      `Miejsce: ${details.locationLabel}`,
    ],
    inviteeActions(details),
    pending ? {} : withIcs(details),
  );
}

export function bookingApprovedEmail(details: BookingEmailDetails): EmailMessage {
  return message(
    details.to,
    `Slotly — spotkanie potwierdzone: ${details.title}`,
    "Spotkanie potwierdzone",
    [
      `Cześć ${details.inviteeName}!`,
      `${details.hostName} potwierdził(a) spotkanie „${details.title}”.`,
      `Termin: ${details.whenLabel}`,
      `Miejsce: ${details.locationLabel}`,
    ],
    inviteeActions(details),
    withIcs(details),
  );
}

export function bookingRescheduledEmail(details: BookingEmailDetails): EmailMessage {
  return message(
    details.to,
    `Slotly — nowy termin: ${details.title}`,
    "Spotkanie zostało przełożone",
    [
      `Cześć ${details.inviteeName}!`,
      `Spotkanie „${details.title}” z ${details.hostName} ma nowy termin.`,
      `Nowy termin: ${details.whenLabel}`,
      `Miejsce: ${details.locationLabel}`,
      ...(details.reason ? [`Powód: ${details.reason}`] : []),
    ],
    inviteeActions(details),
    withIcs(details),
  );
}

export function bookingCancelledEmail(details: BookingEmailDetails): EmailMessage {
  return message(
    details.to,
    `Slotly — anulowano: ${details.title}`,
    "Spotkanie zostało anulowane",
    [
      `Cześć ${details.inviteeName}!`,
      `Spotkanie „${details.title}” z ${details.hostName} (${details.whenLabel}) zostało anulowane.`,
      ...(details.reason ? [`Powód: ${details.reason}`] : []),
    ],
    [],
    withIcs(details),
  );
}

export function bookingDeclinedEmail(details: BookingEmailDetails): EmailMessage {
  return message(
    details.to,
    `Slotly — rezerwacja odrzucona: ${details.title}`,
    "Rezerwacja nie została potwierdzona",
    [
      `Cześć ${details.inviteeName}!`,
      `${details.hostName} nie może potwierdzić spotkania „${details.title}” (${details.whenLabel}).`,
      ...(details.reason ? [`Powód: ${details.reason}`] : []),
      "Możesz wybrać inny termin na stronie rezerwacji.",
    ],
  );
}

export type HostNotificationKind = "created" | "pending" | "rescheduled" | "cancelled";

export function hostBookingNotificationEmail(
  kind: HostNotificationKind,
  details: BookingEmailDetails,
): EmailMessage {
  const titles: Record<HostNotificationKind, string> = {
    created: "Nowa rezerwacja",
    pending: "Nowa rezerwacja czeka na Twoją decyzję",
    rescheduled: "Rezerwacja została przełożona",
    cancelled: "Rezerwacja została anulowana",
  };
  const title = titles[kind];
  return message(
    details.to,
    `Slotly — ${title.toLowerCase()}: ${details.title}`,
    title,
    [
      `${details.inviteeName} — „${details.title}”.`,
      `Termin: ${details.whenLabel}`,
      ...(kind !== "cancelled" ? [`Miejsce: ${details.locationLabel}`] : []),
      ...(details.reason ? [`Powód: ${details.reason}`] : []),
    ],
    details.dashboardUrl
      ? [
          {
            label: kind === "pending" ? "Potwierdź lub odrzuć" : "Zobacz w Slotly",
            url: details.dashboardUrl,
          },
        ]
      : [],
  );
}
