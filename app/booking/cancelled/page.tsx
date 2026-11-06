import { type Metadata } from "next";
import { PublicShell, StepLabel } from "@/components/booking/public-shell";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = {
  title: "Spotkanie anulowane",
  robots: { index: false, follow: false },
};

export default function BookingCancelledPage() {
  return (
    <PublicShell>
      <div className="mx-auto mt-3 w-[calc(100%-24px)] max-w-140 rounded-xl border border-border bg-surface p-6 text-center shadow-md sm:mt-12 sm:p-10">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-subtle text-text-secondary">
          <Icon name="check" size={28} />
        </div>
        <StepLabel>Spotkanie anulowane</StepLabel>
        <h1 className="mt-1 mb-3 text-xl font-bold">Gotowe</h1>
        <p className="mb-6 text-xs leading-5 text-text-secondary" role="status">
          Spotkanie zostało anulowane. Organizator i Ty otrzymacie potwierdzenie e-mailem.
        </p>
        <ButtonLink href="/" variant="secondary">
          Przejdź do Slotly
        </ButtonLink>
      </div>
    </PublicShell>
  );
}
