import {
  hapticFeedback,
  openLink,
  useLaunchParams,
} from "@telegram-apps/sdk-react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import banana from "@/assets/banana-sparkly.webp";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import type { KnownApp } from "./aiApps";
import AppLogo from "./AppLogo";

/** The server that our page in Claude's directory connects to. */
const LISTED_URL = "https://banana-split-tma-lambda.vercel.app/mcp";

/**
 * Our page in Claude's directory. Any other server, like the one for testing,
 * is not in there and gets "Add custom connector" with everything filled in.
 */
const addToClaudeUrl = (connectUrl: string) =>
  connectUrl === LISTED_URL
    ? "https://claude.ai/directory/banana-splitz"
    : "https://claude.ai/customize/connectors?modal=add-custom-connector" +
      `&connectorName=Banana%20Splitz&connectorUrl=${encodeURIComponent(connectUrl)}`;

/** Claude's phone app opens links to this page itself. */
const BACK_TO_CLAUDE = "https://claude.ai/settings/connectors";

/** Also in the walkthrough of Wrapped. */
export const CLAUDE_PITCH =
  "Bring your own Claude. Banana has no AI that reads your expenses.";

interface ConnectClaudeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectUrl: string;
  onCopy: () => void;
  /** Claude was opened, and has not connected yet. */
  waiting: boolean;
  /** Telegram said yes. Claude only has to come to the front. */
  finishing: boolean;
  onStart: () => void;
  /** Claude is connected already, and this adds one more. */
  another: boolean;
}

/** The two that get connected. */
export const BananaToApp = ({ app }: { app: KnownApp }) => (
  <div aria-hidden className="flex items-center">
    <span className="rounded-tile flex size-[76px] items-end justify-center overflow-hidden bg-[#ffe9a0]">
      <img src={banana} alt="" className="-mb-1 h-[66px]" />
    </span>
    <span className="border-muted-foreground/50 w-9 border-t-2 border-dashed" />
    <AppLogo app={app} className="rounded-tile size-[76px]" />
  </div>
);

/** Adds Banana to Claude, which happens outside Telegram. */
export default function ConnectClaudeSheet({
  open,
  onOpenChange,
  connectUrl,
  onCopy,
  waiting,
  finishing,
  onStart,
  another,
}: ConnectClaudeSheetProps) {
  const isIPhone = useLaunchParams().platform === "ios";
  const addToClaude = () => {
    onStart();
    openLink(addToClaudeUrl(connectUrl));
  };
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
          <BananaToApp app="Claude" />
          <p className="text-body mt-5 text-balance">
            {finishing
              ? `Almost done. Go back to Claude to finish${isIPhone ? ", or tap ◀\uFE0E Claude at the top left" : ""}.`
              : waiting
                ? "Waiting for Claude…"
                : another
                  ? "Switch to your other Claude account first, then add it here."
                  : CLAUDE_PITCH}
          </p>
        </div>
      </DrawerBody>
      <DrawerFooter>
        {waiting ? (
          <>
            <Button onClick={() => openLink(BACK_TO_CLAUDE)}>
              Back to Claude
            </Button>
            <Button variant="ghost" onClick={addToClaude}>
              Start again
            </Button>
          </>
        ) : (
          <>
            <Button onClick={addToClaude}>Add to Claude</Button>
            <Button variant="ghost" onClick={onCopy}>
              Copy link instead
            </Button>
          </>
        )}
      </DrawerFooter>
    </TelegramDrawer>
  );
}
