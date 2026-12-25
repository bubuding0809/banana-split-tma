import { hapticFeedback, openLink } from "@telegram-apps/sdk-react";
import { ArrowRight, Copy } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { CodeBlock } from "@repo/ui/components/code-block";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Quote } from "@repo/ui/components/quote";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { StepMockup, StepMockupNote } from "./StepMockup";

/**
 * Opens Claude's "Add custom connector" with everything filled in. On phones
 * it can stop at the list of connectors, so the link is copied first.
 */
const addToClaudeUrl = (connectUrl: string) =>
  "https://claude.ai/customize/connectors?modal=add-custom-connector" +
  `&connectorName=Banana%20Splitz&connectorUrl=${encodeURIComponent(connectUrl)}`;

const EXAMPLES = [
  "Log $12 for lunch, just for me",
  "What do I owe in the Bali group?",
  "Add Netflix, $25 every month",
];

interface ConnectClaudeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connectUrl: string;
  /** Never rejects: it tells the user itself when copying fails. */
  onCopy: () => Promise<void>;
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
            <TimelineTitle>
              Tap{" "}
              <Badge size="label" className="align-text-bottom">
                Add to Claude
                <ArrowRight
                  aria-hidden
                  className="size-[11px]"
                  strokeWidth={3}
                />
              </Badge>{" "}
              below
            </TimelineTitle>
            <TimelineDescription>
              Tap + Add, then Add custom connector, and paste. We&apos;ve copied
              the link for you.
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
        <Section className="mt-6">
          <SectionHeader>Didn&apos;t work?</SectionHeader>
          <SectionContent>
            <CodeBlock>{connectUrl}</CodeBlock>
            <Cell
              tone="primary"
              render={<button type="button" onClick={onCopy} />}
            >
              <CellMedia>
                <Copy strokeWidth={1.8} />
              </CellMedia>
              <CellContent>
                <CellTitle>Copy link</CellTitle>
              </CellContent>
            </Cell>
          </SectionContent>
          <SectionFooter>
            In Claude on your phone or computer, open Customize, then
            Connectors. Tap Add, then Add custom connector, and paste the link.
            Free plans allow one custom connector. On a Team or Enterprise plan,
            the owner has to add it.
          </SectionFooter>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={async () => {
            await onCopy();
            openLink(addToClaudeUrl(connectUrl));
          }}
        >
          Add to Claude
          <ArrowRight className="size-5" strokeWidth={2.5} />
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
