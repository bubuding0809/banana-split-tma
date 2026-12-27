import { NavLink } from "react-router-dom";
import { Gift, History, LogOut, Send, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { Session } from "@/hooks/useSession";

type Props = {
  session: Session;
  onLogout: () => void;
};

const TABS = [
  { to: "/wrapped", name: "Wrapped", Icon: Gift },
  { to: "/broadcast/compose", name: "Compose", Icon: Send },
  { to: "/broadcast/history", name: "History", Icon: History },
];

const tab = (isActive: boolean) =>
  cn(
    "flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px]",
    isActive ? "text-primary font-semibold" : "text-muted-foreground"
  );

/** What the sidebar is on a wide screen. */
export function TabBar({ session, onLogout }: Props) {
  return (
    <nav className="bg-background flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      {TABS.map(({ to, name, Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => tab(isActive)}>
          <Icon className="size-5" /> {name}
        </NavLink>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger className={tab(false)}>
          <UserRound className="size-5" /> Account
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuLabel className="text-muted-foreground px-3 font-normal">
            {session.username ? `@${session.username}` : session.firstName}
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={onLogout}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
