import { cn } from "@/lib/cn";
import { passwordRules, passwordStrength } from "@/lib/validation/password";

const toneByScore = ["bg-border", "bg-error", "bg-warning", "bg-success", "bg-success"];
const textByScore = [
  "text-text-muted",
  "text-error",
  "text-warning",
  "text-success",
  "text-success",
];

export function PasswordStrengthMeter({ value, id }: { value: string; id: string }) {
  const strength = passwordStrength(value);
  return (
    <div id={id} className="grid gap-1.5">
      <div className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <i
            key={level}
            className={cn(
              "h-0.75 flex-1 rounded-full",
              strength.score >= level ? toneByScore[strength.score] : "bg-border",
            )}
          />
        ))}
        <span className={cn("ml-1.5 min-w-22 text-2xs font-semibold", textByScore[strength.score])}>
          {strength.label}
        </span>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-2xs" aria-label="Wymagania hasła">
        {passwordRules.map((rule) => {
          const met = strength.satisfied.includes(rule.id);
          return (
            <li key={rule.id} className={met ? "text-success" : "text-text-muted"}>
              <span aria-hidden="true">{met ? "✓" : "•"}</span> {rule.label}
              <span className="sr-only">{met ? " — spełnione" : " — niespełnione"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
