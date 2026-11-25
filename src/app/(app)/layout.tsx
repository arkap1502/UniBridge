import { AppShell } from "@/components/app/app-shell";
import { getViewer } from "@/lib/viewer";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();

  return <AppShell viewer={viewer}>{children}</AppShell>;
}
