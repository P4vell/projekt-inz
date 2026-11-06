"use client";

import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { questionKindLabels } from "@/lib/event-types";

export type QuestionDraft = {
  key: string;
  id?: string;
  label: string;
  kind: keyof typeof questionKindLabels;
  required: boolean;
  options: string[];
};

export function QuestionsBuilder({
  questions,
  onChange,
  errors,
}: {
  questions: QuestionDraft[];
  onChange: (questions: QuestionDraft[]) => void;
  errors?: Record<string, string>;
}) {
  function update(index: number, patch: Partial<QuestionDraft>) {
    onChange(questions.map((question, i) => (i === index ? { ...question, ...patch } : question)));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    onChange(next);
  }

  return (
    <div className="grid gap-3">
      <div className="rounded-md border border-dashed border-border bg-page p-3 text-xs text-text-secondary">
        Zawsze pytamy o <strong>imię i nazwisko</strong> oraz <strong>adres e-mail</strong>.
      </div>
      {questions.map((question, index) => {
        const labelError = errors?.[`questions.${index}.label`];
        const optionsError = errors?.[`questions.${index}.options`];
        const prefix = `question-${question.key}`;
        return (
          <fieldset key={question.key} className="grid gap-3 rounded-md border border-border p-3">
            <legend className="sr-only">Pytanie {index + 1}</legend>
            <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
              <div className="grid gap-1">
                <label htmlFor={`${prefix}-label`} className="text-2xs font-semibold">
                  Treść pytania
                </label>
                <Input
                  id={`${prefix}-label`}
                  value={question.label}
                  onChange={(event) => update(index, { label: event.target.value })}
                  invalid={Boolean(labelError)}
                  aria-describedby={labelError ? `${prefix}-label-error` : undefined}
                  placeholder="Np. Czego ma dotyczyć spotkanie?"
                />
                {labelError && (
                  <p id={`${prefix}-label-error`} role="alert" className="text-2xs text-error">
                    {labelError}
                  </p>
                )}
              </div>
              <div className="grid gap-1">
                <label htmlFor={`${prefix}-kind`} className="text-2xs font-semibold">
                  Typ odpowiedzi
                </label>
                <Select
                  id={`${prefix}-kind`}
                  value={question.kind}
                  onChange={(event) =>
                    update(index, {
                      kind: event.target.value as QuestionDraft["kind"],
                      options:
                        event.target.value === "select" && question.options.length === 0
                          ? ["", ""]
                          : question.options,
                    })
                  }
                >
                  {Object.entries(questionKindLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {question.kind === "select" && (
              <div className="grid gap-2">
                <span className="text-2xs font-semibold">Opcje</span>
                {question.options.map((option, optionIndex) => (
                  <div key={optionIndex} className="flex items-center gap-2">
                    <Input
                      aria-label={`Opcja ${optionIndex + 1}`}
                      value={option}
                      onChange={(event) =>
                        update(index, {
                          options: question.options.map((value, i) =>
                            i === optionIndex ? event.target.value : value,
                          ),
                        })
                      }
                    />
                    <IconButton
                      icon="x"
                      label={`Usuń opcję ${optionIndex + 1}`}
                      onClick={() =>
                        update(index, {
                          options: question.options.filter((_, i) => i !== optionIndex),
                        })
                      }
                    />
                  </div>
                ))}
                {optionsError && (
                  <p role="alert" className="text-2xs text-error">
                    {optionsError}
                  </p>
                )}
                {question.options.length < 20 && (
                  <Button
                    variant="ghost"
                    size="s"
                    icon="plus"
                    className="w-max"
                    onClick={() => update(index, { options: [...question.options, ""] })}
                  >
                    Dodaj opcję
                  </Button>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs">
                <Checkbox
                  checked={question.required}
                  onChange={(event) => update(index, { required: event.target.checked })}
                />
                Odpowiedź wymagana
              </label>
              <div className="flex items-center gap-1">
                <IconButton
                  icon="chevron-down"
                  className="rotate-180"
                  label="Przenieś wyżej"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
                <IconButton
                  icon="chevron-down"
                  label="Przenieś niżej"
                  disabled={index === questions.length - 1}
                  onClick={() => move(index, 1)}
                />
                <IconButton
                  icon="trash"
                  label="Usuń pytanie"
                  className="hover:text-error"
                  onClick={() => onChange(questions.filter((_, i) => i !== index))}
                />
              </div>
            </div>
          </fieldset>
        );
      })}
      {questions.length < 10 && (
        <Button
          variant="secondary"
          size="s"
          icon="plus"
          className="w-max"
          onClick={() =>
            onChange([
              ...questions,
              { key: crypto.randomUUID(), label: "", kind: "text", required: false, options: [] },
            ])
          }
        >
          Dodaj pytanie
        </Button>
      )}
    </div>
  );
}
