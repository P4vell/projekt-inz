import { Landing } from "@/components/marketing/landing";
import { PublicFooter, PublicHeader } from "@/components/marketing/public-header";
import { currentUserId } from "@/server/auth/session";

export default async function HomePage() {
  const signedIn = Boolean(await currentUserId());
  return (
    <div className="min-h-screen bg-surface text-text">
      <PublicHeader signedIn={signedIn} />
      <Landing />
      <PublicFooter />
    </div>
  );
}
