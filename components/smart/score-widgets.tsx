import { Card, Eyebrow } from "@/components/ui/card";
import { Gauge, Meter } from "@/components/ui/meter";
import { type ScheduleScore } from "@/lib/scheduling/schedule-score";

export function ScoreCard({ score }: { score: ScheduleScore }) {
  return (
    <Card className="flex flex-col items-center gap-6 p-6 text-center sm:flex-row sm:text-left">
      <Gauge value={score.score} label="Wynik harmonogramu" />
      <div>
        <Eyebrow>Wynik harmonogramu</Eyebrow>
        <h2 className="mt-1 text-lg font-semibold">{score.headline}</h2>
        {score.insight && <p className="mt-1 text-xs text-text-secondary">{score.insight}</p>}
      </div>
    </Card>
  );
}

export function BreakdownCard({ score }: { score: ScheduleScore }) {
  return (
    <Card className="grid content-center gap-3.5 p-5">
      <h2 className="sr-only">Składowe wyniku</h2>
      {score.breakdown.map((item) => (
        <div key={item.factor} className="grid grid-cols-[110px_1fr_40px] items-center gap-2.5">
          <span className="text-xs text-text-secondary">{item.label}</span>
          <div>
            <Meter value={item.value} label={item.label} />
            <span className="mt-1 block text-2xs text-text-muted">{item.detail}</span>
          </div>
          <strong className="text-right text-xs tabular-nums">{item.value}%</strong>
        </div>
      ))}
    </Card>
  );
}
