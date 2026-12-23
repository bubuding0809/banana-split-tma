import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { useEffect } from "react";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Section, SectionContent } from "@repo/ui/components/section";
import { FormErrors } from "@/components/form/FormCells";
import { PersonContent } from "@/components/form/PersonCells";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { withForm } from "@/hooks";
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import { InvolvedHeader, plural, SummaryBar } from "./SplitParts";

const SplitEqualConfig = withForm({
  ...formOpts,
  props: { chatId: 0, error: null as string | null },
  render: function Render({ form, chatId, error }) {
    const { amount, currency, participants, payee } = useStore(
      form.store,
      (state) => state.values
    );
    const { data: members } = trpc.chat.getMembers.useQuery({ chatId });

    // Starts with everyone. Only when this mode opens, so clearing everyone
    // later stays possible, and not a change the user made.
    useEffect(() => {
      if (members && form.state.values.participants.length === 0)
        form.setFieldValue(
          "participants",
          members.map(({ id }) => String(id)),
          { dontUpdateMeta: true }
        );
    }, [members, form]);

    const count = participants.length;
    const each = formatCurrencyWithCode(
      toDecimal(amount || "0")
        .dividedBy(count || 1)
        .toNumber(),
      currency
    );
    const setParticipants = (ids: string[]) => {
      hapticFeedback.selectionChanged.ifAvailable();
      form.setFieldValue("participants", ids);
    };

    return (
      <>
        <Section>
          <InvolvedHeader
            payer={members?.find(({ id }) => String(id) === payee)}
          />
          <SectionContent>
            <Cell render={<label />}>
              <CellContent className="text-muted-foreground">
                <CellTitle>Select all members</CellTitle>
              </CellContent>
              <CellAction>
                <Checkbox
                  checked={count > 0 && count === members?.length}
                  onCheckedChange={(checked) =>
                    setParticipants(
                      checked ? (members ?? []).map(({ id }) => String(id)) : []
                    )
                  }
                />
              </CellAction>
            </Cell>
            {members?.map((member) => {
              const id = String(member.id);
              const selected = participants.includes(id);
              return (
                <Cell key={id} render={<label />}>
                  <CellMedia variant="avatar">
                    <MemberAvatar userId={Number(id)} />
                  </CellMedia>
                  <PersonContent person={member}>
                    {selected ? each : "Not selected"}
                  </PersonContent>
                  <CellAction>
                    <Checkbox
                      checked={selected}
                      onCheckedChange={(checked) =>
                        setParticipants(
                          checked
                            ? [...participants, id]
                            : participants.filter((other) => other !== id)
                        )
                      }
                    />
                  </CellAction>
                </Cell>
              );
            })}
          </SectionContent>
          <FormErrors list={[error]} />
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
              <span className="font-semibold">{each}</span>
              <span className="text-footnote text-muted-foreground">each</span>
            </CellAside>
          )}
        </SummaryBar>
      </>
    );
  },
});

export default SplitEqualConfig;
