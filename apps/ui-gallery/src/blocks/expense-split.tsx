import {
  type FocusEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DollarSignIcon,
  EqualIcon,
  KeyboardOffIcon,
  PizzaIcon,
  PlusIcon,
  UserCogIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@repo/ui/components/alert-dialog";
import { AmountInput } from "@repo/ui/components/amount-input";
import { AvatarBadge, AvatarFrame } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { useKeyboardHeight } from "@repo/ui/hooks/use-keyboard-height";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import {
  Empty,
  EmptyContent,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import {
  OptionCard,
  OptionCardDescription,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { SplitBar } from "@repo/ui/components/split-bar";
import { Stepper } from "@repo/ui/components/stepper";
import { cn } from "@repo/ui/lib/utils";
import { MEMBERS, type Person, person } from "./data";
import {
  type Draft,
  type DraftStore,
  exactState,
  splitAmounts,
  splitProblem,
} from "./expense-draft";
import { Errors, Face, PersonContent } from "./expense-fields";
import {
  digitsOf,
  fmtMinor,
  type SplitMode,
  symbolOf,
  toMinor,
  useStore,
} from "./expense-lib";

const MODES = [
  { value: "EQUAL", title: "Equal", text: "Split equally", Icon: EqualIcon },
  {
    value: "SHARES",
    title: "Shares",
    text: "Split by shares",
    Icon: PizzaIcon,
  },
  {
    value: "EXACT",
    title: "Exact",
    text: "Split precisely",
    Icon: DollarSignIcon,
  },
] as const;

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;
const without = (splits: Record<string, string>, id: string) =>
  Object.fromEntries(Object.entries(splits).filter(([key]) => key !== id));

interface ConfigProps {
  store: DraftStore;
  draft: Draft;
  error: string | null;
}

const InvolvedHeader = ({ draft }: { draft: Draft }) => (
  <SectionHeader>
    <span>Who is involved?</span>
    <span>@{person(draft.payee).username} paid</span>
  </SectionHeader>
);

/** Running total above Telegram's bottom buttons. */
const SummaryBar = ({
  title,
  text,
  tone,
  children,
}: {
  title: string;
  text: string;
  tone?: string;
  children?: ReactNode;
}) => (
  <FloatingBar offset={62}>
    <div role="status" className={cn("flex-none whitespace-nowrap", tone)}>
      <div className="font-semibold">{title}</div>
      <div className={cn("text-footnote", !tone && "text-muted-foreground")}>
        {text}
      </div>
    </div>
    {children}
  </FloatingBar>
);

const EqualConfig = ({ store, draft, error }: ConfigProps) => {
  useEffect(() => {
    if (store.get().participants.length === 0)
      store.set({ participants: MEMBERS.map(({ id }) => id) });
    // Only when this mode opens. Clearing everyone later must stay possible.
  }, [store]);
  const setParticipants = (participants: string[]) =>
    store.set({ participants, splitDirty: true });
  const amounts = splitAmounts(draft);
  const distinct = [...new Set(Object.values(amounts))].sort((a, b) => a - b);
  const count = draft.participants.length;

  return (
    <>
      <Section>
        <InvolvedHeader draft={draft} />
        <SectionContent>
          <Cell render={<label />}>
            <CellContent className="text-muted-foreground">
              <CellTitle>Select all members</CellTitle>
            </CellContent>
            <CellAction>
              <Checkbox
                checked={count === MEMBERS.length}
                onCheckedChange={(checked) =>
                  setParticipants(checked ? MEMBERS.map(({ id }) => id) : [])
                }
              />
            </CellAction>
          </Cell>
          {MEMBERS.map((member) => {
            const amount = amounts[member.id];
            return (
              <Cell key={member.id} render={<label />}>
                <CellMedia variant="avatar">
                  <Face person={member} />
                </CellMedia>
                <PersonContent person={member}>
                  {amount === undefined
                    ? "Not selected"
                    : fmtMinor(amount, draft.currency)}
                </PersonContent>
                <CellAction>
                  <Checkbox
                    checked={amount !== undefined}
                    onCheckedChange={(checked) =>
                      setParticipants(
                        checked
                          ? [...draft.participants, member.id]
                          : draft.participants.filter((id) => id !== member.id)
                      )
                    }
                  />
                </CellAction>
              </Cell>
            );
          })}
        </SectionContent>
        <Errors list={[error]} />
      </Section>
      <SummaryBar
        title="Split equally"
        text={
          count > 0
            ? `${plural(count, "member")} selected`
            : "No participants selected"
        }
      >
        {count > 0 && (
          <CellAside className="ml-0 min-w-0 flex-1">
            <span className="font-semibold">
              {distinct
                .map((amount) => fmtMinor(amount, draft.currency))
                .join(" or ")}
            </span>
            <span className="text-footnote text-muted-foreground">each</span>
          </CellAside>
        )}
      </SummaryBar>
    </>
  );
};

const SharesCell = ({
  member,
  shares,
  text,
  onChange,
}: {
  member: Person;
  shares: number;
  text: string;
  onChange: (shares: number) => void;
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const added = shares > 0;
  const wasAdded = useRef(added);
  useEffect(() => {
    if (wasAdded.current === added) return;
    wasAdded.current = added;
    // The focused control was just replaced. Do not leave focus on the page.
    if (document.activeElement === document.body)
      [...(ref.current?.querySelectorAll("button") ?? [])]
        .at(-1)
        ?.focus({ preventScroll: true });
  }, [added]);
  return (
    <Cell>
      <CellMedia variant="avatar">
        <AvatarFrame>
          <Face person={member} />
          {added && <AvatarBadge aria-hidden>{shares}</AvatarBadge>}
        </AvatarFrame>
      </CellMedia>
      <PersonContent person={member}>{text}</PersonContent>
      <CellAction ref={ref}>
        {added ? (
          <Stepper
            aria-label={`Shares for ${member.name}`}
            value={shares}
            min={0}
            max={99}
            onValueChange={(value) => {
              // Null while the field is empty, before a new number is typed.
              if (value !== null) onChange(value);
            }}
          />
        ) : (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Add ${member.name}`}
            onClick={() => onChange(1)}
          >
            Add
          </Button>
        )}
      </CellAction>
    </Cell>
  );
};

const SharesConfig = ({ store, draft, error }: ConfigProps) => {
  const [showDetails, setShowDetails] = useState(false);
  const { currency } = draft;
  const amounts = splitAmounts(draft);
  const sharesOf = (id: string) => Number(draft.splits[id] ?? 0);
  const involved = MEMBERS.filter(({ id }) => sharesOf(id) > 0);
  const totalShares = involved.reduce((sum, { id }) => sum + sharesOf(id), 0);
  const total = toMinor(draft.amount, currency);
  const setShares = (id: string, shares: number) =>
    store.set({
      splits:
        shares > 0
          ? { ...draft.splits, [id]: String(shares) }
          : without(draft.splits, id),
      participants:
        shares > 0
          ? [...new Set([...draft.participants, id])]
          : draft.participants.filter((other) => other !== id),
      splitDirty: true,
    });

  return (
    <>
      <Section>
        <InvolvedHeader draft={draft} />
        <SectionContent>
          {MEMBERS.map((member) => {
            const shares = sharesOf(member.id);
            const amount = fmtMinor(amounts[member.id] ?? 0, currency);
            return (
              <SharesCell
                key={member.id}
                member={member}
                shares={shares}
                text={
                  shares > 0
                    ? `${shares}/${totalShares} - ${amount}`
                    : "No shares"
                }
                onChange={(value) => setShares(member.id, value)}
              />
            );
          })}
        </SectionContent>
        <Errors list={[error]} />
      </Section>
      <SummaryBar
        title="Split by shares"
        text={
          totalShares > 0 ? `Total shares: ${totalShares}` : "No shares added"
        }
      >
        {totalShares > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShowDetails(true)}
          >
            Details
          </Button>
        )}
      </SummaryBar>
      <Drawer open={showDetails} onOpenChange={setShowDetails}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Split configuration</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Section>
              <SectionHeader>
                <span>Share Distribution</span>
                <span>{totalShares} total shares</span>
              </SectionHeader>
              <SectionContent>
                <div className="px-4 pb-3.5 pt-[18px]">
                  <SplitBar
                    aria-label={involved
                      .map(
                        ({ id, name }) =>
                          `${name}: ${plural(sharesOf(id), "share")}`
                      )
                      .join(", ")}
                    segments={involved.map(({ id }) => ({
                      value: sharesOf(id),
                      seed: id,
                    }))}
                  />
                </div>
                {involved.map((member) => (
                  <Cell key={member.id}>
                    <CellMedia variant="avatar">
                      <Face person={member} />
                    </CellMedia>
                    <PersonContent person={member}>
                      {plural(sharesOf(member.id), "share")}
                    </PersonContent>
                    <CellAside className="font-semibold">
                      {fmtMinor(amounts[member.id] ?? 0, currency)}
                    </CellAside>
                  </Cell>
                ))}
              </SectionContent>
            </Section>
            <Section>
              <SectionContent>
                <Cell>
                  <CellMedia>
                    <Badge className="h-[30px] min-w-[30px] font-semibold">
                      {totalShares}
                    </Badge>
                  </CellMedia>
                  <CellContent className="text-primary">
                    {fmtMinor(total / Math.max(1, totalShares), currency)} per
                    share
                  </CellContent>
                  <CellAside className="font-semibold">
                    {fmtMinor(total, currency)} total
                  </CellAside>
                </Cell>
              </SectionContent>
            </Section>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
};

const ParticipantsDrawer = ({
  open,
  onOpenChange,
  participants,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  participants: string[];
  onToggle: (id: string) => void;
}) => (
  <Drawer open={open} onOpenChange={onOpenChange}>
    <DrawerContent>
      <DrawerHeader>
        <DrawerTitle>Participants</DrawerTitle>
      </DrawerHeader>
      <DrawerBody>
        <Section>
          <SectionContent className="grid grid-cols-4 gap-1 px-2 py-[18px]">
            {MEMBERS.map((member) => {
              const selected = participants.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onToggle(member.id)}
                  className={cn(
                    "focus-visible:ring-primary/60 text-caption flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-[12px] p-1 outline-none focus-visible:ring-[3px]",
                    selected && "text-primary"
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "ring-offset-card relative size-[52px] rounded-full ring-offset-[3px]",
                      selected && "ring-primary ring-2"
                    )}
                  >
                    <Face person={member} size={52} />
                    {selected && (
                      <Badge className="ring-card absolute -bottom-1 -right-1 size-[22px] p-0 ring-2">
                        <CheckIcon className="size-3.5" strokeWidth={3.4} />
                      </Badge>
                    )}
                  </span>
                  <span className="max-w-full truncate">{member.name}</span>
                </button>
              );
            })}
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button onClick={() => onOpenChange(false)}>
          Done
          {participants.length > 0 && (
            <Badge className="bg-primary-foreground text-primary">
              {participants.length}
            </Badge>
          )}
        </Button>
      </DrawerFooter>
    </DrawerContent>
  </Drawer>
);

const ExactConfig = ({
  store,
  draft,
  error,
  onSave,
}: ConfigProps & { onSave: () => void }) => {
  const { currency, participants, splits } = draft;
  const [picking, setPicking] = useState(participants.length === 0);
  const [editing, setEditing] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const bar = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardHeight(editing !== null);
  const involved = MEMBERS.filter(({ id }) => participants.includes(id));
  const { diff, ready } = exactState(draft);
  const balanced = diff === 0;
  const complete = splitProblem(draft) === null;

  const move = (by: number) => {
    const index = involved.findIndex(({ id }) => id === editing);
    const target =
      involved[(index + by + involved.length) % involved.length]?.id ?? "";
    const input = inputs.current[target];
    input?.focus({ preventScroll: true });
    input?.select();
    input?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const onBlur = ({ relatedTarget }: FocusEvent) => {
    const stays =
      bar.current?.contains(relatedTarget) ||
      Object.values(inputs.current).some((input) => input === relatedTarget);
    if (!relatedTarget || !stays) setEditing(null);
  };
  const toggle = (id: string) =>
    store.set({
      participants: participants.includes(id)
        ? participants.filter((other) => other !== id)
        : [...participants, id],
      splits: without(splits, id),
      splitDirty: true,
    });
  const difference = diff > 0 ? "remaining" : "excess";
  const tone = balanced ? "text-success" : "text-warning";

  return (
    <>
      <Section>
        <SectionHeader>
          {involved.length > 0 ? "Enter exact amounts" : "Who is involved?"}
        </SectionHeader>
        <SectionContent>
          {involved.length === 0 ? (
            <Empty>
              <EmptyMedia>🍌</EmptyMedia>
              <EmptyTitle>Include participants to split with</EmptyTitle>
              <EmptyContent>
                <Button onClick={() => setPicking(true)}>
                  <PlusIcon className="size-[22px]" />
                  Add Participants
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Cell
              tone="primary"
              render={<button type="button" />}
              onClick={() => setPicking(true)}
            >
              <CellMedia>
                <UserCogIcon strokeWidth={1.7} />
              </CellMedia>
              <CellContent>
                <CellTitle>Edit Participants</CellTitle>
              </CellContent>
            </Cell>
          )}
          {involved.map((member) => (
            <Cell key={member.id} render={<label />}>
              <CellMedia variant="avatar">
                <Face person={member} />
              </CellMedia>
              <CellContent className="max-w-[60%] flex-none">
                <CellTitle>@{member.username}</CellTitle>
              </CellContent>
              <AmountInput
                size="row"
                currency={currency}
                decimals={digitsOf(currency)}
                ref={(element: HTMLInputElement | null) => {
                  inputs.current[member.id] = element;
                }}
                aria-label={`Amount for ${member.name}`}
                enterKeyHint={complete ? "done" : "next"}
                value={splits[member.id] ?? ""}
                onValueChange={(value) => {
                  store.set({
                    splits: value
                      ? { ...splits, [member.id]: value }
                      : without(splits, member.id),
                    splitDirty: true,
                  });
                }}
                onFocus={() => setEditing(member.id)}
                onBlur={onBlur}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  if (complete) onSave();
                  else move(1);
                }}
              />
              <CellAction className="ml-1.5">{symbolOf(currency)}</CellAction>
            </Cell>
          ))}
        </SectionContent>
        <Errors list={[error]} />
      </Section>
      {involved.length === 0 ? (
        <SummaryBar title="Exact amounts" text="No participants selected" />
      ) : editing === null ? (
        <SummaryBar
          tone={tone}
          title={balanced ? "Amounts balanced" : "Enter exact amounts"}
          text={`${ready}/${plural(involved.length, "participant")} ready`}
        >
          <CellAside className={tone}>
            <span className="font-semibold">
              {fmtMinor(
                balanced ? toMinor(draft.amount, currency) : diff,
                currency
              )}
            </span>
            <span className="text-footnote">
              {balanced ? "balanced" : difference}
            </span>
          </CellAside>
        </SummaryBar>
      ) : (
        <FloatingBar
          ref={bar}
          onBlur={onBlur}
          className="py-1 pr-1"
          offset={keyboard || 62}
        >
          <span
            role="status"
            className={cn("font-semibold tabular-nums", tone)}
          >
            {balanced
              ? "Balanced"
              : `${fmtMinor(diff, currency)} ${difference}`}
          </span>
          {/* Keeps focus in the field, so the keyboard stays open. */}
          <span
            className="flex items-center"
            onMouseDown={(event) => event.preventDefault()}
          >
            {complete && keyboard > 0 && (
              <Button size="sm" className="bg-success mr-1" onClick={onSave}>
                Save 🚀
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hide keyboard"
              onClick={() => {
                (document.activeElement as HTMLElement | null)?.blur();
                setEditing(null);
              }}
            >
              <KeyboardOffIcon className="size-[21px]" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous person"
              onClick={() => move(-1)}
            >
              <ChevronUpIcon className="size-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next person"
              onClick={() => move(1)}
            >
              <ChevronDownIcon className="size-6" />
            </Button>
          </span>
        </FloatingBar>
      )}
      <ParticipantsDrawer
        open={picking}
        onOpenChange={setPicking}
        participants={participants}
        onToggle={toggle}
      />
    </>
  );
};

export const SplitStep = ({
  store,
  onSave,
}: {
  store: DraftStore;
  onSave: () => void;
}) => {
  const draft = useStore(store);
  const titleId = useId();
  const [pending, setPending] = useState<SplitMode | null>(null);
  const change = (splitMode: SplitMode) =>
    store.set({
      splitMode,
      participants: [],
      splits: {},
      splitDirty: false,
      triedSplit: false,
    });
  const config = {
    store,
    draft,
    error: draft.triedSplit ? splitProblem(draft) : null,
  };

  return (
    // Leaves room for the summary bar above the bottom buttons.
    <div className="pb-14">
      <Section>
        <SectionHeader id={titleId}>Split by?</SectionHeader>
        <OptionCardGroup
          aria-labelledby={titleId}
          value={draft.splitMode}
          onValueChange={(value) => {
            const mode = value as SplitMode;
            if (draft.splitDirty) setPending(mode);
            else change(mode);
          }}
        >
          {MODES.map(({ value, title, text, Icon }) => (
            <OptionCard key={value} value={value}>
              <Icon aria-hidden />
              <OptionCardTitle>{title}</OptionCardTitle>
              <OptionCardDescription>{text}</OptionCardDescription>
            </OptionCard>
          ))}
        </OptionCardGroup>
      </Section>
      {draft.splitMode === "EQUAL" && <EqualConfig {...config} />}
      {draft.splitMode === "SHARES" && <SharesConfig {...config} />}
      {draft.splitMode === "EXACT" && (
        <ExactConfig {...config} onSave={onSave} />
      )}
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogTitle>Change split mode</AlertDialogTitle>
          <AlertDialogDescription>
            This will reset your current split configuration. Are you sure?
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => pending && change(pending)}
            >
              Yes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
