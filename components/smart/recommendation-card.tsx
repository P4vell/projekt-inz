"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon, type IconName } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { applyRecommendationAction, dismissRecommendationAction } from "@/server/actions/smart";

export type RecommendationView = {
  id: string;
  kind: "focus_block" | "add_buffer" | "limit_day" | "reschedule_meeting" | "adjust_availability";
  title: string;
  description: string;
  scoreBefore: number;
  scoreAfter: number;
  before: string | null;
  after: string | null;
};

const kindIcons: Record<RecommendationView["kind"], IconName> = {
  focus_block: "sparkles",
  add_buffer: "clock",
  limit_day: "calendar",
  reschedule_meeting: "wand",
  adjust_availability: "clock",
};

export function RecommendationCard({
  recommendation,
  compact = false,
}: {
  recommendation: RecommendationView;
  compact?: boolean;
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  const gain = recommendation.scoreAfter - recommendation.scoreBefore;
  const headingId = `recommendation-${recommendation.id}`;

  function apply() {
    startTransition(async () => {
      const result = await applyRecommendationAction(recommendation.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.data.link) setLink(result.data.link);
      toast.success(result.data.message);
    });
  }

  function dismiss() {
    startTransition(async () => {
      const result = await dismissRecommendationAction(recommendation.id);
      if (result.ok) toast.success("Rekomendacja odrzucona.");
      else toast.error(result.error);
    });
  }

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "flex flex-wrap items-start gap-3 rounded-lg border border-teal-100 bg-linear-100 from-teal-50 to-surface sm:flex-nowrap sm:items-center",
        compact ? "p-3" : "p-4",
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-teal-600 text-white">
        <Icon name={kindIcons[recommendation.kind]} size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 id={headingId} className="text-sm font-semibold">
          {recommendation.title}
        </h3>
        <p className="mt-0.5 text-xs text-text-secondary">{recommendation.description}</p>
        {!compact && recommendation.before && recommendation.after && (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-text-muted">
            <span>Teraz: {recommendation.before}</span>
            <Icon name="arrow" size={12} />
            <span className="font-semibold text-teal-700">Po zmianie: {recommendation.after}</span>
          </p>
        )}
        <p className="mt-1 text-2xs font-bold text-teal-700">
          <span className="sr-only">Wynik tygodnia: </span>
          {recommendation.scoreBefore} → {recommendation.scoreAfter} pkt (+{gain} pkt)
        </p>
        {link && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface p-2">
            <code className="min-w-0 flex-1 truncate text-2xs">{link}</code>
            <CopyButton value={link} successMessage="Skopiowano link do zmiany terminu.">
              Kopiuj link
            </CopyButton>
          </div>
        )}
      </div>
      {!link && (
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            variant="smart"
            size="s"
            onClick={apply}
            loading={pending}
            className="flex-1 sm:flex-none"
          >
            Zastosuj
          </Button>
          <Button
            variant="ghost"
            size="s"
            onClick={dismiss}
            disabled={pending}
            className="flex-1 sm:flex-none"
          >
            Odrzuć
          </Button>
        </div>
      )}
    </article>
  );
}
