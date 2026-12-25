import { hapticFeedback, openLink } from "@telegram-apps/sdk-react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import banana from "@/assets/banana-sparkly.webp";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import AppLogo from "./AppLogo";

/** Opens Claude's "Add custom connector" with everything filled in. */
const addToClaudeUrl = (connectUrl: string) =>
  "https://claude.ai/customize/connectors?modal=add-custom-connector" +
  `&connectorName=Banana%20Splitz&connectorUrl=${encodeURIComponent(connectUrl)}`;

interface ConnectClaudeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectUrl: string;
  onCopy: () => void;
}

/** Adds Banana to Claude, which happens outside Telegram. */
export default function ConnectClaudeSheet({
  open,
  onOpenChange,
  connectUrl,
  onCopy,
}: ConnectClaudeSheetProps) {
  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      title="Connect Claude"
    >
      <DrawerBody>
        <div className="flex flex-col items-center px-8 pb-6 pt-4 text-center">
          <div aria-hidden className="flex items-center">
            <span className="rounded-tile flex size-[76px] items-end justify-center overflow-hidden bg-[#ffe9a0]">
              <img src={banana} alt="" className="-mb-1 h-[66px]" />
            </span>
            <span className="border-muted-foreground/50 w-9 border-t-2 border-dashed" />
            <AppLogo name="Claude" className="rounded-tile size-[76px]" />
          </div>
          <p className="text-body mt-5 text-balance">
            Tell Claude “$12 for lunch”, and it&apos;s in Banana.
          </p>
        </div>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={() => openLink(addToClaudeUrl(connectUrl))}>
          Add to Claude
        </Button>
        <Button variant="ghost" onClick={onCopy}>
          Copy link instead
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
