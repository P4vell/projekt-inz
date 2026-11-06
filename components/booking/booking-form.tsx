"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { formatDateTime } from "@/lib/format";
import { createBookingAction, type BookingFormState } from "@/server/actions/booking";
import { StepLabel } from "./public-shell";

export type BookingQuestion = {
  id: string;
  label: string;
  kind: "text" | "textarea" | "select";
  required: boolean;
  options: string[];
};

export function ChosenSlot({
  title,
  subtitle,
  changeHref,
}: {
  title: string;
  subtitle: string;
  changeHref?: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-md border border-primary-200 bg-primary-50 p-3.5">
      <Icon name="calendar" className="mt-0.5 shrink-0 text-primary-600" />
      <div className="grid min-w-0 flex-1">
        <strong className="text-xs">{title}</strong>
        <span className="text-2xs text-text-secondary">{subtitle}</span>
      </div>
      {changeHref && (
        <Link
          href={changeHref}
          scroll={false}
          className="inline-flex min-h-6 items-center text-2xs font-semibold text-primary-600 hover:underline"
        >
          Zmień
        </Link>
      )}
    </div>
  );
}

export function AlternativeSlots({
  error,
  alternatives,
  basePath,
  timeZone,
  extraQuery = "",
}: {
  error: string;
  alternatives: string[];
  basePath: string;
  timeZone: string;
  extraQuery?: string;
}) {
  return (
    <Alert tone="warning" title={error} live className="mb-5">
      {alternatives.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {alternatives.map((value) => (
            <li key={value}>
              <Link
                href={`${basePath}?tz=${encodeURIComponent(timeZone)}&slot=${encodeURIComponent(value)}${extraQuery}`}
                className="inline-flex min-h-8 items-center rounded-md border border-dashed border-teal-500 bg-teal-50 px-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
              >
                {formatDateTime(new Date(value), timeZone)}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <span>Brak wolnych terminów w najbliższym czasie.</span>
      )}
    </Alert>
  );
}

export function BookingForm({
  profileSlug,
  eventSlug,
  start,
  timeZone,
  slotTitle,
  slotSubtitle,
  changeHref,
  basePath,
  questions,
}: {
  profileSlug: string;
  eventSlug: string;
  start: string;
  timeZone: string;
  slotTitle: string;
  slotSubtitle: string;
  changeHref: string;
  basePath: string;
  questions: BookingQuestion[];
}) {
  const [state, action] = useActionState<BookingFormState, FormData>(createBookingAction, null);
  const errors = state?.fieldErrors ?? {};
  const values = state?.values ?? {};
  const alternatives = state?.alternatives;

  return (
    <form action={action} noValidate>
      <StepLabel>Krok 2 z 3</StepLabel>
      <h2 className="mt-1 mb-6 text-xl font-bold">Podaj swoje dane</h2>
      <ChosenSlot title={slotTitle} subtitle={slotSubtitle} changeHref={changeHref} />
      {state && !state.ok && alternatives && (
        <AlternativeSlots
          error={state.error}
          alternatives={alternatives}
          basePath={basePath}
          timeZone={timeZone}
        />
      )}
      {state && !state.ok && !alternatives && (
        <Alert tone="error" title={state.error} live className="mb-5" />
      )}
      <input type="hidden" name="profileSlug" value={profileSlug} />
      <input type="hidden" name="eventSlug" value={eventSlug} />
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="timeZone" value={timeZone} />
      <Field id="name" label="Imię i nazwisko" error={errors.name}>
        <Input
          id="name"
          name="name"
          autoComplete="name"
          placeholder="Piotr Nowak"
          required
          defaultValue={values.name}
          invalid={Boolean(errors.name)}
          aria-describedby={describedBy("name", errors.name)}
        />
      </Field>
      <Field id="email" label="Adres e-mail" error={errors.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="piotr@firma.pl"
          required
          defaultValue={values.email}
          invalid={Boolean(errors.email)}
          aria-describedby={describedBy("email", errors.email)}
        />
      </Field>
      {questions.map((question) => {
        const id = `answer-${question.id}`;
        const name = `answer.${question.id}`;
        const error = errors[name];
        const common = {
          id,
          name,
          required: question.required,
          defaultValue: values[name],
          invalid: Boolean(error),
          "aria-describedby": describedBy(id, error),
        };
        return (
          <Field
            key={question.id}
            id={id}
            label={question.label}
            optional={!question.required}
            error={error}
          >
            {question.kind === "textarea" ? (
              <Textarea {...common} rows={3} />
            ) : question.kind === "select" ? (
              <Select {...common} defaultValue={values[name] ?? ""}>
                <option value="" disabled>
                  Wybierz…
                </option>
                {question.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            ) : (
              <Input {...common} />
            )}
          </Field>
        );
      })}
      <Field id="notes" label="Dodatkowe uwagi" optional error={errors.notes}>
        <Textarea
          id="notes"
          name="notes"
          rows={3}
          placeholder="Wszystko, co warto wiedzieć"
          defaultValue={values.notes}
          invalid={Boolean(errors.notes)}
          aria-describedby={describedBy("notes", errors.notes)}
        />
      </Field>
      <SubmitButton className="mt-1 w-full">Potwierdź rezerwację</SubmitButton>
      <p className="mt-2.5 text-center text-2xs text-text-muted">
        Klikając przycisk, akceptujesz{" "}
        <Link href="/terms" className="underline hover:text-text-secondary">
          warunki rezerwacji
        </Link>{" "}
        i{" "}
        <Link href="/privacy" className="underline hover:text-text-secondary">
          politykę prywatności
        </Link>
        .
      </p>
    </form>
  );
}
