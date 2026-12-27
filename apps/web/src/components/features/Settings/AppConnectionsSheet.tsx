import { hapticFeedback } from "@telegram-apps/sdk-react";
import { format } from "date-fns";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";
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
        <Section>
          <SectionContent>
            {app.connections.map((connection) => {
              const added = `Added ${format(connection.createdAt, "d MMM yyyy")}`;
              return (
                <Cell key={connection.id}>
                  <CellMedia variant="avatar">
                    <AppLogo app={app.known} />
                  </CellMedia>
                  <CellContent>
                    <CellTitle className="font-semibold">{app.name}</CellTitle>
                    <CellCaption>{added}</CellCaption>
                    <LastUsed at={connection.lastUsedAt} />
                  </CellContent>
                  <CellAction>
                    <Button
                      size="sm"
                      variant="glass"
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
          {app.place && (
            <SectionFooter className="break-all">{app.place}</SectionFooter>
          )}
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
