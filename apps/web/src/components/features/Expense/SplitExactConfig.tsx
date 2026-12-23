import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import {
  Check,
  ChevronDown,
  ChevronUp,
  KeyboardOff,
  Plus,
  UserCog,
} from "lucide-react";
import { type FocusEvent, useRef, useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Empty,
  EmptyContent,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useKeyboardHeight } from "@repo/ui/hooks/use-keyboard-height";
import { cn } from "@repo/ui/lib/utils";
import { assetUrls } from "@/assets/urls";
import { FormErrors } from "@/components/form/FormCells";
import { handleOf, type Person } from "@/components/form/PersonCells";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { withForm } from "@/hooks";
import { useHideBottomButtons } from "@/hooks/useBottomButton";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import { plural, SummaryBar } from "./SplitParts";
import { exactProgress, splitProblem } from "./splitProblem";

const ParticipantsDrawer = ({
  open,
  onOpenChange,
  members,
  participants,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Person[];
  participants: string[];
  onToggle: (id: string) => void;
}) => (
  <TelegramDrawer open={open} onOpenChange={onOpenChange} title="Participants">
    <DrawerBody>
      <Section>
        <SectionContent className="grid grid-cols-4 gap-1 px-2 py-[18px]">
          {members.map((member) => {
            const id = String(member.id);
            const selected = participants.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  hapticFeedback.selectionChanged.ifAvailable();
                  onToggle(id);
                }}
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
                  <MemberAvatar userId={Number(id)} size={52} />
                  {selected && (
                    <Badge className="ring-card absolute -bottom-1 -right-1 size-[22px] p-0 ring-2">
                      <Check className="size-3.5" strokeWidth={3.4} />
                    </Badge>
                  )}
                </span>
                <span className="max-w-full truncate">{handleOf(member)}</span>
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
  </TelegramDrawer>
);

const SplitExactConfig = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    error: null as string | null,
    submitText: "",
    onSubmit: () => {},
  },
  render: function Render({ form, chatId, error, submitText, onSubmit }) {
    const values = useStore(form.store, (state) => state.values);
    const { currency, customSplits, participants } = values;
    const [picking, setPicking] = useState(participants.length === 0);
    const [editing, setEditing] = useState<string | null>(null);
    const inputs = useRef<Record<string, HTMLInputElement | null>>({});
    const bar = useRef<HTMLDivElement>(null);

    const { data: members = [] } = trpc.chat.getMembers.useQuery({ chatId });
    const { data: currencies } = trpc.currency.getSupportedCurrencies.useQuery(
      {}
    );
    const symbol =
      currencies?.find(({ code }) => code === currency)?.symbol ?? currency;

    // Above the keyboard there is only room for one bar.
    const keyboard = useKeyboardHeight(editing !== null);
    useHideBottomButtons(editing !== null);

    const involved = participants.flatMap(
      (id) => members.find((member) => String(member.id) === id) ?? []
    );
    const { difference, ready } = exactProgress(values);
    const balanced = difference.isZero();
    const complete = splitProblem(values) === null;
    const tone = balanced ? "text-success" : "text-warning";
    const side = difference.greaterThan(0) ? "remaining" : "excess";
    const gap = formatCurrencyWithCode(difference.abs().toNumber(), currency);

    const setAmount = (id: string, amount: string) => {
      const others = customSplits.filter(({ userId }) => userId !== id);
      form.setFieldValue(
        "customSplits",
        amount ? [...others, { userId: id, amount }] : others
      );
    };
    const toggle = (id: string) => {
      if (participants.includes(id)) {
        form.setFieldValue(
          "participants",
          participants.filter((other) => other !== id)
        );
        setAmount(id, "");
      } else form.setFieldValue("participants", [...participants, id]);
    };

    const move = (by: number) => {
      const index = involved.findIndex(({ id }) => String(id) === editing);
      const next = involved[(index + by + involved.length) % involved.length];
      const input = next && inputs.current[String(next.id)];
      if (!input) return;
      hapticFeedback.selectionChanged.ifAvailable();
      input.focus({ preventScroll: true });
      input.select();
      input.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const stopEditing = () => {
      (document.activeElement as HTMLElement | null)?.blur();
      setEditing(null);
    };
    const submit = () => {
      stopEditing();
      onSubmit();
    };
    const handleBlur = ({ relatedTarget }: FocusEvent) => {
      const stays =
        relatedTarget &&
        (bar.current?.contains(relatedTarget) ||
          Object.values(inputs.current).some(
            (input) => input === relatedTarget
          ));
      if (!stays) setEditing(null);
    };

    return (
      <>
        <Section>
          <SectionHeader>
            {participants.length > 0
              ? "Enter exact amounts"
              : "Who is involved?"}
          </SectionHeader>
          <SectionContent>
            {participants.length === 0 ? (
              <Empty>
                <EmptyMedia>
                  <img
                    alt=""
                    src={assetUrls.bananaCash}
                    className="size-[120px]"
                  />
                </EmptyMedia>
                <EmptyTitle>Include participants to split with</EmptyTitle>
                <EmptyContent>
                  <Button onClick={() => setPicking(true)}>
                    <Plus className="size-[22px]" />
                    Add Participants
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <Cell
                tone="primary"
                render={
                  <button type="button" onClick={() => setPicking(true)} />
                }
              >
                <CellMedia>
                  <UserCog strokeWidth={1.7} />
                </CellMedia>
                <CellContent>
                  <CellTitle>Edit Participants</CellTitle>
                </CellContent>
              </Cell>
            )}
            {involved.map((member) => {
              const id = String(member.id);
              return (
                <Cell key={id} render={<label />}>
                  <CellMedia variant="avatar">
                    <MemberAvatar userId={Number(id)} />
                  </CellMedia>
                  <CellContent className="max-w-[60%] flex-none">
                    <CellTitle>{handleOf(member)}</CellTitle>
                  </CellContent>
                  <AmountInput
                    size="row"
                    currency={currency}
                    ref={(element: HTMLInputElement | null) => {
                      inputs.current[id] = element;
                    }}
                    aria-label={`Amount for ${handleOf(member)}`}
                    enterKeyHint={complete ? "done" : "next"}
                    value={
                      customSplits.find(({ userId }) => userId === id)
                        ?.amount ?? ""
                    }
                    onValueChange={(amount) => setAmount(id, amount)}
                    onFocus={() => setEditing(id)}
                    onBlur={handleBlur}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      if (complete) submit();
                      else move(1);
                    }}
                  />
                  <CellAction className="ml-1.5">{symbol}</CellAction>
                </Cell>
              );
            })}
          </SectionContent>
          <FormErrors list={[error]} />
        </Section>
        {participants.length === 0 ? (
          <SummaryBar title="Exact amounts" text="No participants selected" />
        ) : editing === null ? (
          <SummaryBar
            tone={tone}
            title={balanced ? "Amounts balanced" : "Enter exact amounts"}
            text={`${ready}/${plural(participants.length, "participant")} ready`}
          >
            <CellAside className={tone}>
              <span className="font-semibold">
                {balanced
                  ? formatCurrencyWithCode(Number(values.amount), currency)
                  : gap}
              </span>
              <span className="text-footnote">
                {balanced ? "balanced" : side}
              </span>
            </CellAside>
          </SummaryBar>
        ) : (
          <FloatingBar
            ref={bar}
            onBlur={handleBlur}
            className="py-1 pr-1"
            offset={keyboard}
          >
            <span
              role="status"
              className={cn("font-semibold tabular-nums", tone)}
            >
              {balanced ? "Balanced" : `${gap} ${side}`}
            </span>
            {/* Keeps focus in the field, so the keyboard stays open. */}
            <span
              className="flex items-center"
              onMouseDown={(event) => event.preventDefault()}
            >
              {complete && (
                <Button size="sm" className="bg-success mr-1" onClick={submit}>
                  {submitText}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Hide keyboard"
                onClick={stopEditing}
              >
                <KeyboardOff className="size-[21px]" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous person"
                onClick={() => move(-1)}
              >
                <ChevronUp className="size-6" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next person"
                onClick={() => move(1)}
              >
                <ChevronDown className="size-6" />
              </Button>
            </span>
          </FloatingBar>
        )}
        <ParticipantsDrawer
          open={picking}
          onOpenChange={setPicking}
          members={members}
          participants={participants}
          onToggle={toggle}
        />
      </>
    );
  },
});

export default SplitExactConfig;
