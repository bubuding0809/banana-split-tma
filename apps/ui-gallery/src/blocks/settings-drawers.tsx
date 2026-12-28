import { type ReactNode, useEffect, useState } from "react";
import { ArrowRightIcon, SearchIcon, XIcon } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Quote } from "@repo/ui/components/quote";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTitle,
} from "@repo/ui/components/timeline";
import { cn } from "@repo/ui/lib/utils";
import { expense, fmt, ME, PEOPLE, person } from "./data";
import { PersonAvatar } from "./settings-parts";
import {
  capitalize,
  formatTime,
  getSettings,
  updateSettings,
  useBusy,
  useSettings,
} from "./settings-store";
import { type Params, useNav } from "./shell";

interface DrawerProps {
  params: Params;
  close: () => void;
}

/** A small picture of some Telegram UI, not usable. */
const Mockup = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <SectionContent
    aria-hidden
    className={cn("text-caption mt-2 rounded-[18px] p-2.5", className)}
  >
    {children}
  </SectionContent>
);
const Fine = ({ children }: { children: ReactNode }) => (
  <span className="text-muted-foreground block text-[11px] leading-[14px]">
    {children}
  </span>
);

const CONTACTS = PEOPLE.slice(0, 2).map((contact, index) => ({
  contact,
  seen: index === 0 ? "last seen 5 minutes ago" : "last seen yesterday",
}));

export const AddMember = ({ close }: DrawerProps) => {
  const snackbar = useSnackbar();
  return (
    <>
      <DrawerBody>
        <Quote className="mx-(--page-x) mb-[22px]">
          Wanna bring those friends who refuse to open the mini app?
        </Quote>
        <Timeline className="pb-3">
          <TimelineItem>
            <TimelineTitle>
              Tap the{" "}
              <Badge size="label" className="align-text-bottom">
                Let&apos;s go
                <ArrowRightIcon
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
            <Mockup className="grid gap-1.5">
              <span className="bg-muted rounded-[10px] p-2 text-center">
                👤 Select user(s)
              </span>
              <span className="bg-muted rounded-[10px] p-2 text-center">
                ❌ Cancel
              </span>
            </Mockup>
            <TimelineDescription className="mt-3.5">
              2. Pick your friends
            </TimelineDescription>
            <Mockup className="grid gap-[9px]">
              <div className="relative text-center">
                <span className="bg-muted text-muted-foreground absolute left-0 top-1 grid size-[22px] place-items-center rounded-full">
                  <XIcon className="size-[11px]" strokeWidth={2.6} />
                </span>
                <span className="font-semibold">Select Users</span>
                <Fine>0/10</Fine>
              </div>
              <div className="bg-muted text-muted-foreground flex h-[26px] items-center justify-center gap-[5px] rounded-full text-[12px]">
                <SearchIcon className="size-[11px]" />
                Search
              </div>
              <Fine>FREQUENT CONTACTS</Fine>
              {CONTACTS.map(({ contact, seen }) => {
                const [first, last] = contact.name.split(" ");
                return (
                  <div key={contact.id} className="flex items-center gap-[9px]">
                    <span className="border-chevron size-3.5 rounded-full border-[1.5px]" />
                    <PersonAvatar person={contact} size={28} />
                    <div>
                      {first} <span className="font-semibold">{last}</span>
                      <Fine>{seen}</Fine>
                    </div>
                  </div>
                );
              })}
            </Mockup>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Swipe back to the app</TimelineTitle>
          </TimelineItem>
        </Timeline>
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={() => {
            close();
            snackbar.show({ title: "This opens the bot chat in Telegram" });
          }}
        >
          Let&apos;s go
          <ArrowRightIcon className="size-5" strokeWidth={2.5} />
        </Button>
      </DrawerFooter>
    </>
  );
};

/** Jamie is settled up and the others are not, so both states can be seen. */
const BALANCES: Record<string, { amount: number; currency: string }[]> = {
  me: [
    { amount: 40.2, currency: "SGD" },
    { amount: -13000, currency: "JPY" },
  ],
  alex: [
    { amount: 67.4, currency: "SGD" },
    { amount: -13000, currency: "JPY" },
  ],
  sam: [
    { amount: -66.6, currency: "SGD" },
    { amount: 39000, currency: "JPY" },
  ],
};
const EXAMPLE = expense("e1");

export const RemoveMember = ({ params, close }: DrawerProps) => {
  const { push } = useNav();
  const snackbar = useSnackbar();
  const [busy, run] = useBusy();
  const [loading, setLoading] = useState(true);
  const member = person(typeof params.id === "string" ? params.id : "jamie");
  const you = member.id === ME.id;
  const first = member.name.split(" ")[0];
  const balances = BALANCES[member.id] ?? [];

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(timer);
  }, []);

  const balanceLabel = (amount: number) => {
    if (you) return amount > 0 ? "You are owed" : "You owe";
    return amount > 0 ? `${first} is owed` : `${first} owes`;
  };
  const confirm = () =>
    run(() => {
      updateSettings({
        members: getSettings().members.filter(({ id }) => id !== member.id),
      });
      close();
      snackbar.show({
        title: you ? "You left the group" : `${member.name} removed`,
      });
      if (you) push("home");
    });

  const who = (
    <div className="mb-[18px] flex flex-col items-center px-4 text-center">
      <PersonAvatar person={member} size={64} />
      <div className="text-body mt-2 font-semibold">{member.name}</div>
      <div className="text-callout text-muted-foreground">
        @{member.username}
      </div>
    </div>
  );

  if (loading)
    return (
      <DrawerBody>
        {who}
        <div className="grid h-[150px] place-items-center">
          <Spinner className="size-7" />
        </div>
      </DrawerBody>
    );

  if (balances.length > 0)
    return (
      <>
        <DrawerBody>
          {who}
          <Quote variant="destructive" className="mx-(--page-x) mb-4">
            {you ? "You have" : `${first} has`} outstanding balances in this
            group. Settle up before {you ? "leaving" : "removing them"}.
          </Quote>
          <Section className="mb-3">
            <SectionContent>
              {balances.map(({ amount, currency }) => (
                <Cell key={currency}>
                  <CellContent>
                    <CellTitle>{balanceLabel(amount)}</CellTitle>
                  </CellContent>
                  <CellAction
                    className={cn(
                      "tabular-nums",
                      amount < 0 ? "text-destructive" : "text-success"
                    )}
                  >
                    {fmt(amount, currency)}
                  </CellAction>
                </Cell>
              ))}
            </SectionContent>
          </Section>
        </DrawerBody>
        <DrawerFooter>
          <Button
            onClick={() => {
              close();
              push("group", { tab: "balance" });
            }}
          >
            Settle up first
            <ArrowRightIcon className="size-5" strokeWidth={2.5} />
          </Button>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        </DrawerFooter>
      </>
    );

  return (
    <>
      <DrawerBody>
        {who}
        <Quote className="mx-(--page-x) mb-[22px]">
          {you
            ? "Here's what happens when you leave the group."
            : "Here's what happens when you remove them."}
        </Quote>
        <Timeline className="pb-3">
          <TimelineItem>
            <TimelineTitle>Past expenses stay</TimelineTitle>
            <TimelineDescription>
              Their name and share remain on every expense they were part of.
              History is preserved.
            </TimelineDescription>
            <Mockup className="flex items-center gap-2.5">
              <PersonAvatar person={person(EXAMPLE.payer)} size={32} />
              <div className="min-w-0 flex-1">
                {EXAMPLE.title}
                <Fine>Split with {member.name} + 2 others</Fine>
              </div>
              <span className="font-semibold tabular-nums">
                {fmt(EXAMPLE.amount, EXAMPLE.currency)}
              </span>
            </Mockup>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>They stop counting forward</TimelineTitle>
            <TimelineDescription>
              New expenses won&apos;t include them. Future balances are
              calculated as if they aren&apos;t in the group.
            </TimelineDescription>
          </TimelineItem>
          <TimelineItem>
            <TimelineTitle>Re-add anytime</TimelineTitle>
            <TimelineDescription>
              Use Add Member to bring them back later. Their history reappears
              automatically.
            </TimelineDescription>
          </TimelineItem>
        </Timeline>
      </DrawerBody>
      <DrawerFooter>
        <Button variant="destructive" loading={busy} onClick={confirm}>
          {you ? "Leave group" : "Remove from group"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={close}>
          Cancel
        </Button>
      </DrawerFooter>
    </>
  );
};

const ZONES =
  "UTC +0,America/New_York -5,America/Chicago -6,America/Denver -7,America/Los_Angeles -8,America/Phoenix -7,America/Toronto -5,America/Vancouver -8,America/Mexico_City -6,America/Sao_Paulo -3,America/Buenos_Aires -3,America/Lima -5,America/Santiago -4,Europe/London +0,Europe/Berlin +1,Europe/Paris +1,Europe/Rome +1,Europe/Moscow +3,Europe/Istanbul +3,Europe/Athens +2,Europe/Dublin +0,Asia/Dubai +4,Asia/Riyadh +3,Asia/Jerusalem +2,Asia/Tehran +3:30,Asia/Tokyo +9,Asia/Shanghai +8,Asia/Singapore +8,Asia/Kolkata +5:30,Asia/Bangkok +7,Asia/Jakarta +7,Asia/Manila +8,Asia/Kuala_Lumpur +8,Asia/Hong_Kong +8,Asia/Seoul +9,Asia/Taipei +8,Asia/Karachi +5,Asia/Dhaka +6,Asia/Kathmandu +5:45,Asia/Almaty +6,Australia/Sydney +10,Australia/Melbourne +10,Australia/Perth +8,Pacific/Auckland +12,Pacific/Fiji +12,Pacific/Guam +10,Africa/Cairo +2,Africa/Johannesburg +2,Africa/Nairobi +3,Africa/Lagos +1"
    .split(",")
    .map((entry) => {
      const [value = "", offset = ""] = entry.split(" ");
      return { value, label: `${value.replace(/_/g, " ")} (GMT${offset})` };
    });
const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
].map((value) => ({ value, label: capitalize(value) }));

const SelectRow = ({
  label,
  name,
  items,
  value,
  onValueChange,
}: {
  label: string;
  name: string;
  items: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
}) => (
  <Select
    name={name}
    items={items}
    value={value}
    onValueChange={(next) => next !== null && onValueChange(next)}
  >
    <Cell render={<SelectTrigger aria-label={label} />}>
      <CellContent>
        <CellTitle>{label}</CellTitle>
      </CellContent>
      <CellAction>
        <SelectValue />
      </CellAction>
    </Cell>
    <SelectContent>
      {items.map((item) => (
        <SelectItem key={item.value} value={item.value}>
          {item.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const EditReminder = ({ close }: DrawerProps) => {
  const { reminder } = useSettings();
  const [busy, run] = useBusy();
  const [zone, setZone] = useState(reminder.zone);
  const [day, setDay] = useState(reminder.day);
  const [time, setTime] = useState(reminder.time);
  const dirty =
    zone !== reminder.zone || day !== reminder.day || time !== reminder.time;
  return (
    <>
      <DrawerBody>
        <Section className="mb-0">
          <SectionContent>
            <SelectRow
              label="TZ"
              name="zone"
              items={ZONES}
              value={zone}
              onValueChange={setZone}
            />
            <SelectRow
              label="Day of Week"
              name="day"
              items={DAYS}
              value={day}
              onValueChange={setDay}
            />
            <Cell>
              <CellContent>
                <CellTitle>Time</CellTitle>
              </CellContent>
              <CellAction>
                <DateInput
                  type="time"
                  name="time"
                  aria-label="Time"
                  aria-invalid={!time}
                  aria-describedby={time ? undefined : "reminder-time-error"}
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                >
                  {time ? formatTime(time) : "--:--"}
                </DateInput>
              </CellAction>
            </Cell>
          </SectionContent>
          {!time && (
            <SectionFooter
              id="reminder-time-error"
              className="text-destructive"
            >
              Time is required
            </SectionFooter>
          )}
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button
          disabled={!dirty || !time || busy}
          onClick={() =>
            run(() => {
              updateSettings({ reminder: { ...reminder, zone, day, time } });
              close();
            })
          }
        >
          {busy ? (
            <>
              <Spinner className="size-5" />
              Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
      </DrawerFooter>
    </>
  );
};
