import { type ReactNode } from "react";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { Icon, type IconName } from "@/components/ui/icon";

export function HostPanel({
  hostName,
  avatarUrl,
  title,
  description,
  details,
  note,
}: {
  hostName: string;
  avatarUrl: string | null;
  title: string;
  description?: string | null;
  details: Array<{ icon: IconName; label: ReactNode }>;
  note?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="booking-title"
      className="border-b border-border bg-[linear-gradient(155deg,var(--color-primary-50),var(--color-surface)_65%)] p-6 md:p-8 lg:border-r lg:border-b-0 lg:p-12"
    >
      <Avatar
        name={hostName}
        src={avatarUrl}
        size="l"
        tone={toneForName(hostName)}
        ring
        className="mb-4 size-12 md:mb-6 md:size-16"
      />
      <p className="text-2xs font-bold tracking-[0.06em] text-primary-600 uppercase">{hostName}</p>
      <h1
        id="booking-title"
        className="mt-2 mb-3 text-xl leading-7 font-bold tracking-[-0.015em] md:text-[28px] md:leading-9"
      >
        {title}
      </h1>
      {description && (
        <p className="hidden text-base leading-[22px] whitespace-pre-line text-text-secondary lg:block">
          {description}
        </p>
      )}
      <ul className="my-6 hidden gap-3.5 border-y border-border py-6 lg:grid">
        {details.map((detail, index) => (
          <li key={index} className="flex items-center gap-2.5 text-sm text-text-secondary">
            <Icon name={detail.icon} className="shrink-0 text-primary-600" />
            <span className="min-w-0 break-words">{detail.label}</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-text-secondary lg:hidden">
        {details.map((detail, index) => (
          <li key={index} className="flex items-center gap-1.5">
            <Icon name={detail.icon} size={16} className="shrink-0 text-primary-600" />
            <span>{detail.label}</span>
          </li>
        ))}
      </ul>
      {note && (
        <div className="mt-5 hidden items-start gap-2.5 rounded-md border border-teal-100 bg-teal-50 p-3 text-2xs leading-4 text-teal-700 sm:flex lg:mt-0">
          <Icon name="sparkles" size={18} className="shrink-0" />
          <span>{note}</span>
        </div>
      )}
    </section>
  );
}
