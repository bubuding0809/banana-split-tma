import { type ReactNode, useState } from "react";
import { RepeatIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@repo/ui/components/alert-dialog";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Empty, EmptyMedia, EmptyTitle } from "@repo/ui/components/empty";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { category, fmt, MEMBERS, person } from "./data";
import {
  BigEmoji,
  HalvesCard,
  PersonHalf,
  ScheduleCard,
  SplitList,
  StakeHalf,
  Summary,
} from "./details-parts";
import { Errors, RepeatCells } from "./expense-fields";
import {
  allocate,
  currencyOf,
  findTemplate,
  fmtMinor,
  fromKey,
  longDate,
  nextUpcoming,
  type Recurrence,
  recurrenceError,
  removeTemplate,
  repeatLabel,
  shortDate,
  sortDays,
  type Template,
  templates,
  toMinor,
  toSchedule,
  useStore,
} from "./expense-lib";
import { NativeButtons, type Params, useNav } from "./shell";

const Spender = ({ template }: { template: Template }) =>
  template.payer === "me" ? (
    <span className="text-primary">You spend</span>
  ) : (
    <>{person(template.payer).name} spends</>
  );

const NothingHere = ({ title }: { title: string }) => (
  <Empty>
    <EmptyMedia>🔁</EmptyMedia>
    <EmptyTitle>{title}</EmptyTitle>
  </Empty>
);

const TemplateCell = ({
  template,
  onClick,
  children,
}: {
  template: Template;
  onClick?: () => void;
  /** Right side. */
  children: ReactNode;
}) => (
  <Cell
    render={onClick ? <button type="button" /> : undefined}
    onClick={onClick}
  >
    <CellMedia variant="avatar">
      <EmojiTile>{category(template.cat).emoji}</EmojiTile>
    </CellMedia>
    <CellContent className="text-footnote">
      <span>
        <Spender template={template} />
      </span>
      <span className="text-callout font-semibold tabular-nums">
        {currencyOf(template.currency).flag}{" "}
        {fmt(template.amount, template.currency)}
      </span>
      <span className="text-muted-foreground">
        on <span className="text-foreground font-medium">{template.title}</span>
      </span>
    </CellContent>
    {children}
  </Cell>
);

const DeleteDialog = ({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogTitle>Delete recurring expense?</AlertDialogTitle>
      <AlertDialogDescription>
        Future occurrences won&apos;t fire. Past expenses are kept.
      </AlertDialogDescription>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm}>
          Delete
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export const RecurringList = () => {
  const { list } = useStore(templates);
  const { open } = useNav();
  return (
    <Section>
      {list.length > 0 && <SectionHeader>Recurring expenses</SectionHeader>}
      <SectionContent>
        {list.length === 0 && (
          <NothingHere title="No recurring expenses yet." />
        )}
        {list.map((template) => {
          const { id, anchor, endDate } = template;
          const next = nextUpcoming(fromKey(anchor), template);
          const ended = endDate && next > new Date(`${endDate}T23:59:59`);
          return (
            <TemplateCell
              key={id}
              template={template}
              onClick={() => open("recurring-details", { id })}
            >
              <CellAside className="text-caption gap-1.5">
                <span className="flex items-center gap-[5px]">
                  <IconTile
                    color="purple"
                    className="size-[18px] rounded-full [&>svg]:size-[11px]"
                  >
                    <RepeatIcon strokeWidth={2.8} />
                  </IconTile>
                  {repeatLabel(template)}
                </span>
                <span className="text-muted-foreground">
                  {ended
                    ? `Ends ${shortDate(fromKey(endDate))}`
                    : `Next ${shortDate(next)}`}
                </span>
              </CellAside>
            </TemplateCell>
          );
        })}
      </SectionContent>
    </Section>
  );
};

const SPLIT_METHOD = {
  EQUAL: "Split equally",
  EXACT: "Split exactly",
  SHARES: "Split by shares",
};

export const RecurringDetails = ({
  params,
  close,
}: {
  params: Params;
  close: () => void;
}) => {
  // Kept in state, so a deleted template stays visible while the drawer closes.
  const [template] = useState(() => findTemplate(params.id));
  const { push } = useNav();
  const snackbar = useSnackbar();
  const [asking, setAsking] = useState(false);
  if (!template)
    return (
      <DrawerBody>
        <NothingHere title="No recurring expenses yet." />
      </DrawerBody>
    );

  const { amount, currency, payer, splitMode, splits } = template;
  const { emoji, title: categoryTitle } = category(template.cat);
  const people = MEMBERS.filter(({ id }) => template.participants.includes(id));
  const parts = allocate(
    toMinor(amount, currency),
    people.map(({ id }) => (splitMode === "EQUAL" ? 1 : (splits?.[id] ?? 0)))
  );
  const start = fromKey(template.anchor);
  return (
    <>
      <DrawerBody>
        <Summary
          picture={<BigEmoji>{emoji}</BigEmoji>}
          title={template.title}
          amount={fmt(amount, currency)}
          caption={`${categoryTitle} · ${start > new Date() ? "Starts" : "Since"} ${longDate(start)}`}
        />
        <ScheduleCard schedule={template} />
        <HalvesCard>
          <PersonHalf label="Paid by" id={payer} />
          <StakeHalf
            repeats
            payer={payer}
            shares={Object.fromEntries(
              people.map(({ id }, index) => [id, parts[index] ?? 0])
            )}
            format={(minor) => fmtMinor(minor, currency)}
          />
        </HalvesCard>
        <SplitList
          mode={splitMode}
          people={people.map(({ id }, index) => ({
            id,
            amount: fmtMinor(parts[index] ?? 0, currency),
          }))}
        />
      </DrawerBody>
      <DrawerFooter className="grid-cols-2">
        <Button variant="destructive-secondary" onClick={() => setAsking(true)}>
          Delete
        </Button>
        <Button
          onClick={() => {
            close();
            push("edit-recurring", { id: template.id });
          }}
        >
          Edit
        </Button>
      </DrawerFooter>
      <DeleteDialog
        open={asking}
        onOpenChange={setAsking}
        onConfirm={() => {
          removeTemplate(template.id);
          close();
          snackbar.show({ title: "Recurring expense deleted" });
        }}
      />
    </>
  );
};

const recurrenceOf = (template: Template): Recurrence => ({
  preset: template.interval === 1 ? template.frequency : "CUSTOM",
  customFrequency: template.frequency,
  customInterval: template.interval,
  weekdays: template.weekdays,
  endDate: template.endDate,
});
/** Same text for the same schedule, whichever preset it came from. */
const fingerprint = (value: Recurrence) => {
  const { frequency, interval, weekdays } = toSchedule(value);
  return [frequency, interval, ...sortDays(weekdays), value.endDate].join();
};

export const EditRecurring = ({ params }: { params: Params }) => {
  const [template] = useState(() => findTemplate(params.id));
  const [value, setValue] = useState(() => template && recurrenceOf(template));
  const { back } = useNav();
  const snackbar = useSnackbar();
  const [asking, setAsking] = useState(false);
  if (!template || !value)
    return (
      <Section>
        <SectionContent>
          <NothingHere title="Couldn't load this recurring expense." />
        </SectionContent>
      </Section>
    );

  const never = value.preset === "NONE";
  const error = recurrenceError(value, template.anchor);
  const unchanged = fingerprint(value) === fingerprint(recurrenceOf(template));
  const save = () => {
    templates.set({
      list: templates
        .get()
        .list.map((item) =>
          item.id === template.id
            ? { ...item, ...toSchedule(value), endDate: value.endDate }
            : item
        ),
    });
    back();
    snackbar.show({ title: "Schedule updated" });
  };
  return (
    <>
      <Section>
        <SectionHeader>Editing</SectionHeader>
        <SectionContent>
          <TemplateCell template={template}>
            <CellAction className="text-footnote">
              {SPLIT_METHOD[template.splitMode]}
            </CellAction>
          </TemplateCell>
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Schedule</SectionHeader>
        <SectionContent>
          <RepeatCells
            value={value}
            onChange={setValue}
            startDate={template.anchor}
          />
        </SectionContent>
        <Errors list={[error]} />
        {never && (
          <SectionFooter>
            To stop this expense from repeating, delete it.
          </SectionFooter>
        )}
      </Section>
      <NativeButtons>
        <Button variant="destructive-secondary" onClick={() => setAsking(true)}>
          Delete
        </Button>
        <Button disabled={Boolean(error) || never || unchanged} onClick={save}>
          Save
        </Button>
      </NativeButtons>
      <DeleteDialog
        open={asking}
        onOpenChange={setAsking}
        onConfirm={() => {
          removeTemplate(template.id);
          back();
          snackbar.show({ title: "Recurring expense deleted" });
        }}
      />
    </>
  );
};
