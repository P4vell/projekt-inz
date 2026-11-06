import { redirect } from "next/navigation";
import { currentUserId } from "@/server/auth/session";

export default async function RootPage() {
  redirect((await currentUserId()) ? "/app" : "/login");
}
