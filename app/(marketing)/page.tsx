import { Landing } from "@/components/marketing/landing";
import { PublicFooter, PublicHeader } from "@/components/marketing/public-header";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-surface text-text">
      <PublicHeader signedIn={false} />
      <Landing />
      <PublicFooter />
    </div>
  );
}
