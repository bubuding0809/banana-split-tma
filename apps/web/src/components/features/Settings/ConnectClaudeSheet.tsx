import { hapticFeedback, openLink } from "@telegram-apps/sdk-react";
import { Copy, Plus } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { CodeBlock } from "@repo/ui/components/code-block";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Quote } from "@repo/ui/components/quote";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { StepMockup, StepMockupNote } from "./StepMockup";

const CLAUDE_CONNECTORS_URL = "https://claude.ai/customize/connectors";

const EXAMPLES = [
  "Log $12 for lunch, just for me",
  "What do I owe in the Bali group?",
  "Add Netflix, $25 every month",
];

interface ConnectClaudeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectUrl: string;
  onCopy: () => void;
}

/** How to add Banana to Claude, which happens outside Telegram. */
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
        <Quote className="mx-4 mb-[22px]">
          Too lazy to log it? Tell your own AI, and it goes into Banana.
        </Quote>
        <Timeline className="pb-3">
          <TimelineItem>
            <TimelineTitle>Copy your link</TimelineTitle>
            <CodeBlock className="bg-card rounded-tile mt-2">
              {connectUrl}
            </CodeBlock>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Open Connectors on claude.ai</TimelineTitle>
            <TimelineDescription>
              It&apos;s under Customize. Use a browser or the desktop app. Once
              it&apos;s connected, the phone app has it too.
            </TimelineDescription>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Add Banana</TimelineTitle>
            <TimelineDescription>
              Tap{" "}
              <Badge size="label" className="align-text-bottom">
                <Plus aria-hidden className="size-[11px]" strokeWidth={3} />
                Add
              </Badge>
              , then Add custom connector. Paste the link.
            </TimelineDescription>
            <StepMockup className="grid gap-1.5">
              <span className="font-semibold">Add custom connector</span>
              <span className="bg-muted rounded-[10px] p-2">
                <StepMockupNote>Name</StepMockupNote>
                Banana Splitz
              </span>
              <span className="bg-muted rounded-[10px] p-2">
                <StepMockupNote>Link</StepMockupNote>
                <span className="block truncate">{connectUrl}</span>
              </span>
            </StepMockup>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Connect, and log in with Telegram</TimelineTitle>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Ask away</TimelineTitle>
            <TimelineDescription>
              In a chat, tap +, then Connectors, and turn Banana on.
            </TimelineDescription>
            <StepMockup className="grid justify-items-end gap-1.5">
              {EXAMPLES.map((example) => (
                <span
                  key={example}
                  className="bg-muted rounded-[10px] px-2.5 py-2"
                >
                  {example}
                </span>
              ))}
            </StepMockup>
          </TimelineItem>
        </Timeline>
        <p className="text-footnote text-muted-foreground mx-6 mt-3">
          Claude acts as you in all your groups. You can disconnect it here any
          time. On a Team or Enterprise plan, the owner has to add it first.
          More AI apps soon.
        </p>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={onCopy}>
          <Copy className="size-5" strokeWidth={2} />
          Copy link
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            hapticFeedback.impactOccurred("light");
            openLink(CLAUDE_CONNECTORS_URL);
          }}
        >
          Open claude.ai
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
