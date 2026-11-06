import { type Metadata } from "next";
import Link from "next/link";
import { LoadHeatmap } from "@/components/smart/heatmap";
import { PreferencesButton } from "@/components/smart/preferences-dialog";
import { RecommendationCard } from "@/components/smart/recommendation-card";
import { BreakdownCard, ScoreCard } from "@/components/smart/score-widgets";
import { Badge } from "@/components/ui/badge";
import { Card, PageHeading, SectionHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { formatIsoDateRange } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/session";
import { getPreferences } from "@/server/services/preferences";
import { getSmartOverview, type WeekChoice } from "@/server/services/smart";
import { preferencesDraft, recommendationView } from "@/server/services/smart/views";

export const metadata: Metadata = { title: "Inteligentne planowanie" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function recommendationsCopy(count: number): string {
  if (count === 1) return "1 sposób na spokojniejszy tydzień.";
  if (count >= 2 && count <= 4) return `${count} sposoby na spokojniejszy tydzień.`;
  return `${count} sposobów na spokojniejszy tydzień.`;
}

export default async function SmartSchedulingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const week: WeekChoice = params.week === "next" ? "next" : "current";
  const [overview, preferences] = await Promise.all([
    getSmartOverview(user.id, week),
    getPreferences(user.id),
  ]);
  const hasWeekendMeetings = overview.heatmap.rows.some(
    (row) => row.weekday > 5 && row.cells.some((cell) => cell.minutes > 0),
  );
  const views = overview.recommendations.map((row) => recommendationView(row, overview.timeZone));

  return (
    <>
      <PageHeading
        eyebrow="Inteligentne planowanie"
        eyebrowTone="smart"
        title="Zdrowszy rytm pracy"
        description="Optymalizuj spotkania, chroniąc czas na skupienie."
        actions={
          <>
            <Segmented
              label="Tydzień"
              items={[
                {
                  key: "current",
                  label: "Ten tydzień",
                  href: "/app/smart-scheduling",
                  active: week === "current",
                },
                {
                  key: "next",
                  label: "Następny",
                  href: "/app/smart-scheduling?week=next",
                  active: week === "next",
                },
              ]}
            />
            <PreferencesButton initial={preferencesDraft(preferences)} />
          </>
        }
      />

      <div className="grid gap-5 md:grid-cols-2">
        <ScoreCard score={overview.score} />
        <BreakdownCard score={overview.score} />
      </div>

      <Card className="mt-5 p-6">
        <SectionHeading
          title="Obciążenie tygodnia"
          description={`${formatIsoDateRange(overview.dates[0] ?? overview.weekStart, overview.dates[6] ?? overview.weekStart)} · Im ciemniejsze pole, tym więcej spotkań.`}
          action={
            <Badge tone="smart" icon="sparkles">
              Analiza na żywo
            </Badge>
          }
        />
        <div className="mt-5">
          <LoadHeatmap heatmap={overview.heatmap} showWeekend={hasWeekendMeetings} />
        </div>
      </Card>

      <section aria-labelledby="recommendations-heading" className="mt-6 grid gap-2.5">
        <SectionHeading
          id="recommendations-heading"
          title="Rekomendacje"
          description={
            views.length > 0
              ? recommendationsCopy(views.length)
              : "Na razie nie mamy nic do poprawienia."
          }
        />
        {views.length === 0 ? (
          <Card>
            <EmptyState
              tone="smart"
              icon="sparkles"
              title="Twój tydzień wygląda dobrze"
              description={
                overview.canCreateFocusBlocks
                  ? "Wrócimy z podpowiedziami, gdy w kalendarzu pojawią się nowe spotkania."
                  : "Połącz Google Calendar, aby Slotly mógł też rezerwować bloki skupienia."
              }
              action={
                overview.canCreateFocusBlocks ? undefined : (
                  <Link
                    href="/app/integrations"
                    className="text-sm font-semibold text-teal-700 hover:underline"
                  >
                    Przejdź do integracji
                  </Link>
                )
              }
            />
          </Card>
        ) : (
          views.map((view) => <RecommendationCard key={view.id} recommendation={view} />)
        )}
      </section>
    </>
  );
}
