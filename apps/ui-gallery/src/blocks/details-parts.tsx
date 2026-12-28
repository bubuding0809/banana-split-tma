import type { CSSProperties, ReactNode } from "react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellAside,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import { Face, tap } from "./chat-parts";
import { chatName } from "./chat-store";
import { person } from "./data";
import {
  fromKey,
  longDate,
  nextUpcoming,
  repeatLabel,
  type Schedule,
  type SplitMode,
  WEEKDAYS,
} from "./expense-lib";

/** Parts shared by the expense, recurring, payment and transfer details. */

export const Summary = ({
  picture,
  title,
  amount,
  caption,
}: {
  picture: ReactNode;
  title: string;
  /** Left out when the picture already shows it. */
  amount?: string;
  caption: string;
}) => (
  <div className="mx-(--page-x) mb-5 flex flex-col items-center text-center">
    {picture}
    <h2 className="text-heading wrap-anywhere mt-3 font-semibold">{title}</h2>
    {amount && (
      <p
        className={cn(
          "wrap-anywhere font-bold tabular-nums",
          amount.length > 12 ? "text-title mt-1" : "text-hero"
        )}
      >
        {amount}
      </p>
    )}
    <p className="text-callout text-muted-foreground mt-1">{caption}</p>
  </div>
);

export const BigEmoji = ({ children }: { children: string }) => (
  <EmojiTile className="size-16 rounded-[20px] text-[34px]">
    {children}
  </EmojiTile>
);

const Halves = ({ children }: { children: ReactNode }) => (
  <div className="divide-border grid auto-cols-fr grid-flow-col divide-x py-3">
    {children}
  </div>
);
export const HalvesCard = ({ children }: { children: ReactNode }) => (
  <Section className="mb-3">
    <SectionContent>
      <Halves>{children}</Halves>
    </SectionContent>
  </Section>
);

const Half = ({
  label,
  media,
  children,
}: {
  label?: string;
  media?: ReactNode;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "flex min-w-0 gap-2.5 px-4",
      label ? "items-start" : "items-center"
    )}
  >
    {media && <div className="mt-0.5">{media}</div>}
    <div className="min-w-0 flex-1">
      {label && (
        <div className="text-footnote text-muted-foreground">{label}</div>
      )}
      <div className="wrap-anywhere font-semibold tabular-nums">{children}</div>
    </div>
  </div>
);

export const PersonHalf = ({ label, id }: { label: string; id: string }) => (
  <Half label={label} media={<Face id={id} size={36} />}>
    <span className="block truncate">{person(id).name}</span>
  </Half>
);

/** What it comes down to for you. */
export const StakeHalf = ({
  payer,
  shares,
  format,
  repeats,
}: {
  payer: string;
  shares: Record<string, number>;
  format: (amount: number) => string;
  repeats?: boolean;
}) => {
  const lent = Object.entries(shares).reduce(
    (sum, [id, share]) => (id === "me" ? sum : sum + share),
    0
  );
  if (payer === "me" && lent >= 0.01)
    return (
      <Half label={repeats ? "You lend" : "You lent"}>{format(lent)}</Half>
    );
  if (shares.me === undefined)
    return (
      <Half>
        <span className="text-muted-foreground">Not involved</span>
      </Half>
    );
  return <Half label="Your share">{format(shares.me)}</Half>;
};

const LOOSE =
  "translate-x-(--x) translate-y-(--y) motion-safe:animate-come-apart";
const to = (x: number, y: number) =>
  ({ "--x": `${x}px`, "--y": `${y}px` }) as CSSProperties;

const Pizza = ({ cuts }: { cuts: number[] }) =>
  cuts.map((from, i) => {
    const until = cuts[i + 1] ?? (cuts[0] ?? 0) + 360;
    const point = (degrees: number, reach: number) => {
      const angle = (degrees * Math.PI) / 180;
      return [Math.cos(angle) * reach, Math.sin(angle) * reach] as const;
    };
    const slice = (radius: number) =>
      `M0 0L${point(from, radius).join(" ")}A${radius} ${radius} 0 0 1 ${point(until, radius).join(" ")}Z`;
    const toppings: number[] = [];
    for (let at = from + 45; at < until; at += 90) toppings.push(at);
    return (
      <g
        key={from}
        className={LOOSE}
        style={to(...point((from + until) / 2, 3))}
      >
        <path d={slice(19)} fill="#e0913a" />
        <path d={slice(15.5)} fill="#ffd84d" />
        {toppings.map((at) => {
          const [cx, cy] = point(at, 9.5);
          return <circle key={at} cx={cx} cy={cy} r={2.6} fill="#e8503a" />;
        })}
        <path
          d={slice(19)}
          fill="none"
          stroke="var(--card)"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </g>
    );
  });

const Coins = () =>
  [2, 4, 1].map((count, pile) => (
    <g key={pile} transform={`translate(${(pile - 1) * 13.5} 13)`}>
      {Array.from({ length: count }, (_, i) => (
        <g key={i} className={LOOSE} style={to(0, -i * 1.6)}>
          <g transform={`translate(0 ${-i * 5})`}>
            <path
              d="M-6 0v3.4a6 2.6 0 0 0 12 0V0Z"
              fill="#e0913a"
              stroke="var(--card)"
              strokeWidth={0.6}
            />
            <ellipse rx={6} ry={2.6} fill="#ffd84d" />
          </g>
        </g>
      ))}
    </g>
  ));

const SPLIT_LABEL: Record<SplitMode, string> = {
  EQUAL: "Split equally",
  SHARES: "Split by shares",
  EXACT: "Split exactly",
};

/** How it was split, then what that makes for each person. */
export const SplitList = ({
  mode,
  people,
}: {
  mode: SplitMode;
  /** In this order. */
  people: { id: string; amount: string }[];
}) => (
  <Section className="mb-3">
    <SectionContent>
      <Cell>
        <CellMedia className="[&>svg]:-mx-[3px] [&>svg]:size-9">
          <svg aria-hidden viewBox="-24 -24 48 48" className="overflow-visible">
            {mode === "EXACT" ? (
              <Coins />
            ) : (
              <Pizza
                cuts={mode === "EQUAL" ? [-90, 0, 90, 180] : [-90, 90, 180]}
              />
            )}
          </svg>
        </CellMedia>
        <CellContent>
          <CellTitle className="font-semibold">{SPLIT_LABEL[mode]}</CellTitle>
        </CellContent>
        <CellAction>
          {people.length} {people.length === 1 ? "person" : "people"}
        </CellAction>
      </Cell>
      {people.map(({ id, amount }) => (
        <Cell key={id} className={cn(id === "me" && "font-semibold")}>
          <CellMedia>
            <Face id={id} size={30} />
          </CellMedia>
          <CellContent>
            <CellTitle>{person(id).name}</CellTitle>
          </CellContent>
          <CellAside>{amount}</CellAside>
        </Cell>
      ))}
    </SectionContent>
  </Section>
);

export const NoteCard = ({ children }: { children: string }) => (
  <Section className="mb-3">
    <SectionContent>
      <Cell>
        <CellContent>
          <CellLabel className="text-muted-foreground">Note</CellLabel>
          <CellTitle wrap>{children}</CellTitle>
        </CellContent>
      </Cell>
    </SectionContent>
  </Section>
);

/** How often it repeats, when next, and until when. */
export const ScheduleCard = ({
  schedule,
  onManage,
}: {
  schedule: Schedule & { anchor: string; endDate?: string };
  /** Adds a row that leads to the schedule. */
  onManage?: () => void;
}) => {
  const { anchor, endDate, weekdays } = schedule;
  const next = nextUpcoming(fromKey(anchor), schedule);
  const isOver =
    endDate !== undefined && next > new Date(`${endDate}T23:59:59`);
  return (
    <Section className="mb-3">
      <SectionContent>
        <Halves>
          <Half label="Repeats">
            {repeatLabel(schedule)}
            {weekdays.length > 0 && (
              <div className="text-footnote text-muted-foreground font-normal">
                {WEEKDAYS.filter(({ id }) => weekdays.includes(id))
                  .map(({ full }) => full.slice(0, 3))
                  .join(", ")}
              </div>
            )}
          </Half>
          <Half label={isOver ? "Ends" : "Next"}>
            {longDate(isOver ? fromKey(endDate) : next)}
          </Half>
        </Halves>
        {endDate && !isOver && (
          <Cell>
            <CellContent>
              <CellTitle>Ends</CellTitle>
            </CellContent>
            <CellAction>{longDate(fromKey(endDate))}</CellAction>
          </Cell>
        )}
        {onManage && (
          <Cell tone="primary" render={tap(onManage)}>
            <CellContent>
              <CellTitle>Manage schedule</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
        )}
      </SectionContent>
    </Section>
  );
};

const Place = ({ id }: { id: string }) => (
  <div className="flex w-24 flex-col items-center gap-1.5">
    <Avatar size={64}>
      <AvatarFallback seed={id}>{chatName(id)[0]}</AvatarFallback>
    </Avatar>
    <span className="text-footnote wrap-anywhere line-clamp-2 min-h-9 text-balance text-center font-medium">
      {chatName(id)}
    </span>
  </div>
);

/** Two groups, and the debt that went from one to the other. */
export const MovePicture = ({
  from,
  to: target,
  amount,
}: {
  from: string;
  to: string;
  amount: string;
}) => (
  <div className="relative mx-auto flex w-[272px] justify-between pt-11">
    <svg
      aria-hidden
      viewBox="0 0 88 12"
      className="text-muted-foreground/60 absolute left-[92px] top-[70px] h-3 w-[88px] fill-none stroke-current"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 6H82" strokeDasharray="0.1 6" />
      <path d="M81 1.5 86 6l-5 4.5" />
    </svg>
    <span className="absolute left-12 top-0 translate-x-44">
      <span className="bg-primary text-primary-foreground text-callout block -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 font-semibold tabular-nums">
        {amount}
      </span>
    </span>
    <Place id={from} />
    <Place id={target} />
  </div>
);
