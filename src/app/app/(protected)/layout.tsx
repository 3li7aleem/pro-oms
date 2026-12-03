import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, locked } = await getSession();
  if (!user) {
    redirect("/app/login");
  }

  return <AppShell initialLocked={locked}>{children}</AppShell>;
}
