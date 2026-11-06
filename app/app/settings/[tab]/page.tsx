import { type Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode } from "react";
import { DeleteAccountButton } from "@/components/settings/delete-account-button";
import { PasswordForm } from "@/components/settings/password-form";
import { ProfileForm } from "@/components/settings/profile-form";
import { SignOutOthersButton } from "@/components/settings/sign-out-others-button";
import { Badge } from "@/components/ui/badge";
import { Card, PageHeading } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/tabs";
import { env } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { timeZoneOptions } from "@/lib/time-zones";
import { settingsTabs, type SettingsTab } from "@/lib/validation/settings";
import { avatarUrl, requireOnboardedUser } from "@/server/auth/session";
import { getAccountOverview } from "@/server/services/account";

const tabLabels: Record<SettingsTab, string> = {
  profile: "Profil",
  account: "Konto",
  security: "Bezpieczeństwo",
  danger: "Strefa zagrożenia",
};

type Params = Promise<{ tab: string }>;

function isTab(value: string): value is SettingsTab {
  return (settingsTabs as readonly string[]).includes(value);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tab } = await params;
  return { title: isTab(tab) ? `Ustawienia — ${tabLabels[tab]}` : "Ustawienia" };
}

function Section({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="border-b border-border p-4 last:border-b-0 sm:p-7">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-140">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-1 text-xs text-text-secondary">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default async function SettingsPage({ params }: { params: Params }) {
  const { tab } = await params;
  if (!isTab(tab)) notFound();
  const user = await requireOnboardedUser();
  const timeZone = user.profile.timeZone;
  const overview = tab === "profile" ? null : await getAccountOverview(user.id, user.sessionId);
  if (tab !== "profile" && !overview) notFound();

  return (
    <>
      <PageHeading
        eyebrow="Konto"
        title="Ustawienia"
        description="Zarządzaj profilem i bezpieczeństwem."
      />
      <Card className="overflow-hidden p-0">
        <div className="border-b border-border p-3">
          <LinkTabs
            label="Sekcje ustawień"
            tabs={settingsTabs.map((key) => ({
              href: `/app/settings/${key}`,
              label: tabLabels[key],
              active: key === tab,
            }))}
          />
        </div>

        {tab === "profile" && (
          <ProfileForm
            initial={{
              name: user.name,
              slug: user.profile.slug,
              bio: user.profile.bio ?? "",
              timeZone,
              avatarUrl: avatarUrl(user),
            }}
            publicPrefix={`${new URL(env().APP_URL).host}/`}
            timeZones={timeZoneOptions()}
          />
        )}

        {tab === "account" && overview && (
          <>
            <Section
              title="Adres e-mail"
              description="Na ten adres wysyłamy powiadomienia o rezerwacjach i linki do resetu hasła."
            >
              <p className="flex items-center gap-2 text-sm">
                <Icon name="mail" size={18} className="text-text-muted" />
                <span className="font-semibold">{overview.email}</span>
              </p>
            </Section>
            <Section
              title="Metody logowania"
              description="Możesz logować się hasłem, kontem Google lub obiema metodami."
            >
              <ul className="grid gap-3">
                <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
                  <span className="flex items-center gap-2.5 text-sm">
                    <Icon name="lock" size={18} className="text-text-muted" /> E-mail i hasło
                  </span>
                  {overview.hasPassword ? (
                    <Badge tone="success" icon="check">
                      Aktywne
                    </Badge>
                  ) : (
                    <Link
                      href="/app/settings/security"
                      className="text-xs font-semibold text-primary-600 hover:underline"
                    >
                      Ustaw hasło
                    </Link>
                  )}
                </li>
                <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
                  <span className="flex min-w-0 items-center gap-2.5 text-sm">
                    <Icon name="google" size={18} />
                    <span className="truncate">
                      Google{overview.google ? ` · ${overview.google.email}` : ""}
                    </span>
                  </span>
                  {overview.google?.status === "connected" ? (
                    <Badge tone="success" icon="check">
                      Połączone
                    </Badge>
                  ) : (
                    <Link
                      href="/app/integrations"
                      className="text-xs font-semibold text-primary-600 hover:underline"
                    >
                      {overview.google ? "Połącz ponownie" : "Połącz konto Google"}
                    </Link>
                  )}
                </li>
              </ul>
            </Section>
            <Section title="Język i format" description="Slotly działa po polsku, w formacie 24h.">
              <p className="text-sm text-text-secondary">
                Konto założone {formatDate(overview.createdAt, timeZone)}.
              </p>
            </Section>
          </>
        )}

        {tab === "security" && overview && (
          <>
            <Section
              title={overview.hasPassword ? "Zmień hasło" : "Ustaw hasło"}
              description="Po zmianie hasła wylogujemy Cię ze wszystkich innych urządzeń."
            >
              <PasswordForm hasPassword={overview.hasPassword} />
            </Section>
            <Section
              title="Aktywne sesje"
              description="Urządzenia, na których jesteś zalogowany. Sesja wygasa po 30 dniach."
              action={<SignOutOthersButton disabled={overview.sessions.length <= 1} />}
            >
              <ul className="grid gap-2">
                {overview.sessions.map((session, index) => (
                  <li
                    key={`${session.createdAt.getTime()}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                  >
                    <span className="grid">
                      <strong className="text-sm">{session.device}</strong>
                      <small className="text-2xs text-text-muted">
                        Zalogowano {formatDateTime(session.createdAt, timeZone)}
                      </small>
                    </span>
                    {session.current && <Badge tone="primary">To urządzenie</Badge>}
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}

        {tab === "danger" && overview && (
          <Section
            title="Usuń konto"
            description="Ta operacja jest nieodwracalna. Usuniemy wszystkie Twoje dane z Slotly."
            action={
              <DeleteAccountButton
                email={overview.email}
                googleConnected={overview.google !== null}
                upcomingCount={overview.upcomingBookings}
              />
            }
          />
        )}
      </Card>
    </>
  );
}
