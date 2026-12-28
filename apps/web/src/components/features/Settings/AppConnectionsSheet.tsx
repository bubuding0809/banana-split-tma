import { hapticFeedback } from "@telegram-apps/sdk-react";
import { format } from "date-fns";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Section, SectionContent } from "@repo/ui/components/section";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import type { AppConnection, ConnectedAppGroup } from "./aiApps";
import AppLogo from "./AppLogo";
import LastUsed from "./LastUsed";

interface AppConnectionsSheetProps {
  app: ConnectedAppGroup;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDisconnect: (connection: AppConnection) => void;
  disconnecting: boolean;
  /** Left out while connecting is switched off. */
  onAdd?: () => void;
}

/** Every connection of one app, as with one Claude at work and one at home. */
export default function AppConnectionsSheet({
  app,
  open,
  onOpenChange,
  onDisconnect,
  disconnecting,
  onAdd,
}: AppConnectionsSheetProps) {
  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      title={app.name}
    >
      <DrawerBody>
        <div className="mb-4 grid justify-items-center gap-2 px-4 text-center">
          <AppLogo app={app.known} className="size-14 rounded-[14px]" />
          {app.place && (
            <p className="text-callout text-muted-foreground break-all">
              {app.place}
            </p>
          )}
        </div>
        <Section>
          <SectionContent>
            {app.connections.map((connection) => {
              const added = `Added ${format(connection.createdAt, "d MMM yyyy")}`;
              return (
                <Cell key={connection.id}>
                  <CellContent>
                    <CellTitle>{added}</CellTitle>
                    <LastUsed at={connection.lastUsedAt} />
                  </CellContent>
                  <CellAction>
                    <Button
                      size="sm"
                      variant="glass"
                      className="android:bg-muted"
                      aria-label={`Disconnect ${app.name}, ${added}`}
                      disabled={disconnecting}
                      onClick={() => onDisconnect(connection)}
                    >
                      Disconnect
                    </Button>
                  </CellAction>
                </Cell>
              );
            })}
          </SectionContent>
        </Section>
      </DrawerBody>
      {onAdd && (
        <DrawerFooter>
          <Button onClick={onAdd}>Add another</Button>
        </DrawerFooter>
      )}
    </TelegramDrawer>
  );
}
