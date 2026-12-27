import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TabBar } from "./TabBar";
import type { Session } from "@/hooks/useSession";

type Props = {
  session: Session;
  onLogout: () => void;
};

export function AdminShell({ session, onLogout }: Props) {
  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <Sidebar session={session} onLogout={onLogout} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)]">
        <Outlet />
      </div>
      <TabBar session={session} onLogout={onLogout} />
    </div>
  );
}
