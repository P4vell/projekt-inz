import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppNotFound() {
  return (
    <Card>
      <EmptyState
        icon="search"
        title="Nie znaleziono"
        description="Ten element nie istnieje albo nie masz do niego dostępu."
        action={<ButtonLink href="/app">Wróć na pulpit</ButtonLink>}
      />
    </Card>
  );
}
