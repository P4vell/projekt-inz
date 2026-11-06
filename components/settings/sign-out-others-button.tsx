"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { signOutOtherSessionsAction } from "@/server/actions/settings";

export function SignOutOthersButton({ disabled }: { disabled: boolean }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="s"
      icon="logout"
      loading={pending}
      disabled={disabled}
      onClick={() =>
        startTransition(async () => {
          const result = await signOutOtherSessionsAction();
          if (result?.ok) toast.success(result.data.message);
          else if (result) toast.error(result.error);
        })
      }
    >
      Wyloguj inne sesje
    </Button>
  );
}
