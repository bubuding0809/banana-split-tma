import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { useEffect, useRef, useState } from "react";
import { AvatarBadge, AvatarFrame } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { SplitBar } from "@repo/ui/components/split-bar";
import { Stepper } from "@repo/ui/components/stepper";
import { FormErrors } from "@/components/form/FormCells";
import {
  handleOf,
  type Person,
  PersonContent,
} from "@/components/form/PersonCells";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { withForm } from "@/hooks";
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import { InvolvedHeader, plural, SummaryBar } from "./SplitParts";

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
  const actions = useRef<HTMLSpanElement>(null);
  const added = shares > 0;
  const wasAdded = useRef(added);
  useEffect(() => {
    if (wasAdded.current === added) return;
    wasAdded.current = added;
    // The focused control was just replaced. Do not leave focus on the page.
    if (document.activeElement === document.body)
      [...(actions.current?.querySelectorAll("button") ?? [])]
        .at(-1)
        ?.focus({ preventScroll: true });
  }, [added]);

  const change = (next: number) => {
    hapticFeedback.impactOccurred.ifAvailable("medium");
    onChange(next);
  };
  return (
    <Cell>
      <CellMedia variant="avatar">
        <AvatarFrame>
          <MemberAvatar userId={Number(member.id)} />
          {added && <AvatarBadge aria-hidden>{shares}</AvatarBadge>}
        </AvatarFrame>
      </CellMedia>
      <PersonContent person={member}>{text}</PersonContent>
      <CellAction ref={actions}>
        {added ? (
          <Stepper
            aria-label={`Shares for ${handleOf(member)}`}
            value={shares}
            min={0}
            max={99}
            step={1}
            format={{ maximumFractionDigits: 0 }}
            onValueChange={(value) => {
              // Null while the field is empty, before a new number is typed.
              if (value !== null) change(Math.round(value));
            }}
          />
        ) : (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Add ${handleOf(member)}`}
            onClick={() => change(1)}
          >
            Add
          </Button>
        )}
      </CellAction>
    </Cell>
  );
};

const SplitShareConfig = withForm({
  ...formOpts,
  props: { chatId: 0, error: null as string | null },
  render: function Render({ form, chatId, error }) {
    const { amount, currency, customSplits, participants, payee } = useStore(
      form.store,
      (state) => state.values
    );
    const [showDetails, setShowDetails] = useState(false);
    const { data: members = [] } = trpc.chat.getMembers.useQuery({ chatId });

    const sharesOf = (id: string) =>
      Number(customSplits.find(({ userId }) => userId === id)?.amount ?? 0);
    const totalShares = customSplits.reduce(
      (sum, split) => sum + (Number(split.amount) || 0),
      0
    );
    const costOf = (shares: number) =>
      formatCurrencyWithCode(
        toDecimal(amount || "0")
          .times(shares)
          .dividedBy(totalShares || 1)
          .toNumber(),
        currency
      );
    const involved = members.filter(({ id }) => sharesOf(String(id)) > 0);

    const setShares = (id: string, shares: number) => {
      const others = customSplits.filter(({ userId }) => userId !== id);
      form.setFieldValue(
        "customSplits",
        shares > 0
          ? [...others, { userId: id, amount: String(shares) }]
          : others
      );
      form.setFieldValue(
        "participants",
        shares > 0
          ? [...new Set([...participants, id])]
          : participants.filter((other) => other !== id)
      );
    };

    return (
      <>
        <Section>
          <InvolvedHeader
            payer={members.find(({ id }) => String(id) === payee)}
          />
          <SectionContent>
            {members.map((member) => {
              const id = String(member.id);
              const shares = sharesOf(id);
              return (
                <SharesCell
                  key={id}
                  member={member}
                  shares={shares}
                  text={
                    shares > 0
                      ? `${shares}/${totalShares} - ${costOf(shares)}`
                      : "No shares"
                  }
                  onChange={(next) => setShares(id, next)}
                />
              );
            })}
          </SectionContent>
          <FormErrors list={[error]} />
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
        <TelegramDrawer
          open={showDetails}
          onOpenChange={setShowDetails}
          title="Split configuration"
        >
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
                        (member) =>
                          `${handleOf(member)}: ${plural(sharesOf(String(member.id)), "share")}`
                      )
                      .join(", ")}
                    segments={involved.map(({ id }) => ({
                      value: sharesOf(String(id)),
                      seed: String(id),
                    }))}
                  />
                </div>
                {involved.map((member) => {
                  const shares = sharesOf(String(member.id));
                  return (
                    <Cell key={String(member.id)}>
                      <CellMedia variant="avatar">
                        <MemberAvatar userId={Number(member.id)} />
                      </CellMedia>
                      <PersonContent person={member}>
                        {plural(shares, "share")}
                      </PersonContent>
                      <CellAside className="font-semibold">
                        {costOf(shares)}
                      </CellAside>
                    </Cell>
                  );
                })}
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
                    {costOf(1)} per share
                  </CellContent>
                  <CellAside className="font-semibold">
                    {costOf(totalShares)} total
                  </CellAside>
                </Cell>
              </SectionContent>
            </Section>
          </DrawerBody>
        </TelegramDrawer>
      </>
    );
  },
});

export default SplitShareConfig;
