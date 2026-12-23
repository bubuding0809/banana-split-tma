import { hapticFeedback, openTelegramLink } from "@telegram-apps/sdk-react";
import { ArrowRight, Search, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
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

interface AddMemberSheetProps {
  chatId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLaunchBot?: () => void;
}

const EXAMPLE_CONTACTS = [
  { first: "Alex", last: "Carter", seen: "last seen 5 minutes ago" },
  { first: "Sam", last: "Wilson", seen: "last seen yesterday" },
];

export default function AddMemberSheet({
  chatId,
  open,
  onOpenChange,
  onLaunchBot,
}: AddMemberSheetProps) {
  const handleOpenBot = () => {
    hapticFeedback.impactOccurred("light");
    onLaunchBot?.();
    const deepLink = `${import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK}?start=ADD_MEMBER${chatId}`;
    openTelegramLink(deepLink);
    onOpenChange(false);
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      title="Add members"
    >
      <DrawerBody>
        <Quote className="mx-4 mb-[22px]">
          Wanna bring those friends who refuse to open the mini app?
        </Quote>
        <Timeline className="pb-3">
          <TimelineItem>
            <TimelineTitle>
              Tap the{" "}
              <Badge size="label" className="align-text-bottom">
                Let&apos;s go
                <ArrowRight
                  aria-hidden
                  className="size-[11px]"
                  strokeWidth={3}
                />
              </Badge>{" "}
              button below to open the bot chat
            </TimelineTitle>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Pick your contacts</TimelineTitle>
            <TimelineDescription>
              1. Tap the keyboard button to open the contact picker
            </TimelineDescription>
            <StepMockup className="grid gap-1.5">
              <span className="bg-muted rounded-[10px] p-2 text-center">
                👤 Select user(s)
              </span>
              <span className="bg-muted rounded-[10px] p-2 text-center">
                ❌ Cancel
              </span>
            </StepMockup>
            <TimelineDescription className="mt-3.5">
              2. Pick your friends
            </TimelineDescription>
            <StepMockup className="grid gap-[9px]">
              <div className="relative text-center">
                <span className="bg-muted text-muted-foreground absolute left-0 top-1 grid size-[22px] place-items-center rounded-full">
                  <X className="size-[11px]" strokeWidth={2.6} />
                </span>
                <span className="font-semibold">Select Users</span>
                <StepMockupNote>0/10</StepMockupNote>
              </div>
              <div className="bg-muted text-muted-foreground flex h-[26px] items-center justify-center gap-[5px] rounded-full text-[12px]">
                <Search className="size-[11px]" />
                Search
              </div>
              <StepMockupNote>FREQUENT CONTACTS</StepMockupNote>
              {EXAMPLE_CONTACTS.map(({ first, last, seen }) => (
                <div key={first} className="flex items-center gap-[9px]">
                  <span className="border-chevron size-3.5 rounded-full border-[1.5px]" />
                  <Avatar size={28}>
                    <AvatarFallback seed={first.toLowerCase()}>
                      {first[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    {first} <span className="font-semibold">{last}</span>
                    <StepMockupNote>{seen}</StepMockupNote>
                  </div>
                </div>
              ))}
            </StepMockup>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Swipe back to the app</TimelineTitle>
          </TimelineItem>
        </Timeline>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={handleOpenBot}>
          Let&apos;s go
          <ArrowRight className="size-5" strokeWidth={2.5} />
        </Button>
      </DrawerFooter>
    </TelegramDrawer>
  );
}
