import { type Metadata } from "next";
import { PageHeading } from "@/components/ui/card";
import { requireOnboardedUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Pulpit" };

export default async function DashboardPage() {
  const user = await requireOnboardedUser();
  const firstName = user.name.split(" ")[0] ?? user.name;
  return <PageHeading title={`Dzień dobry, ${firstName}`} description="Oto Twój plan na dziś." />;
}
