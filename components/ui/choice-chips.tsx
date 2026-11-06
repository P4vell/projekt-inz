import { cn } from "@/lib/cn";

export type Choice = { value: string; label: string };

export function ChoiceChips({
  name,
  legend,
  choices,
  defaultValue,
  value,
  onChange,
  multiple,
  defaultValues,
  values,
  className,
}: {
  name: string;
  legend: string;
  choices: Choice[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string, checked: boolean) => void;
  multiple?: boolean;
  defaultValues?: string[];
  values?: string[];
  className?: string;
}) {
  return (
    <fieldset className={cn("flex flex-wrap gap-1", className)}>
      <legend className="sr-only">{legend}</legend>
      {choices.map((choice) => {
        const controlled = multiple ? values !== undefined : value !== undefined;
        const checkedProps = controlled
          ? { checked: multiple ? values?.includes(choice.value) : value === choice.value }
          : {
              defaultChecked: multiple
                ? defaultValues?.includes(choice.value)
                : defaultValue === choice.value,
            };
        return (
          <label key={choice.value} className="relative">
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={choice.value}
              className="peer sr-only"
              onChange={(event) => onChange?.(choice.value, event.target.checked)}
              {...checkedProps}
            />
            <span
              className={cn(
                "inline-flex min-h-8 items-center rounded-sm border border-border bg-surface px-2.5 text-xs text-text-secondary select-none",
                "peer-checked:border-teal-500 peer-checked:bg-teal-50 peer-checked:font-semibold peer-checked:text-teal-700",
                "peer-focus-visible:focus-ring",
              )}
            >
              {choice.label}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
