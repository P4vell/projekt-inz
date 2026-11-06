import { Suspense } from "react";
import { Landing } from "@/components/marketing/landing";
import { PublicFooter, PublicHeader } from "@/components/marketing/public-header";
import { FlashToast } from "@/components/ui/flash-toast";
import { currentUserId } from "@/server/auth/session";

export default async function HomePage() {
  const signedIn = Boolean(await currentUserId());
  return (
    <div className="min-h-screen bg-surface text-text">
      <Suspense>
        <FlashToast param="account" messages={{ deleted: "Twoje konto zostało usunięte." }} />
      </Suspense>
      <PublicHeader signedIn={signedIn} />
      <Landing />
      <PublicFooter />
    </div>
  );
}
