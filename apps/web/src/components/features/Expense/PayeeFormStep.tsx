import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  Cell,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  type Person,
  PersonRadioCell,
  PersonRadioSection,
} from "@/components/form/PersonCells";
import { withForm } from "@/hooks";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import { plural } from "./SplitParts";

const PayeeFormStep = withForm({
  ...formOpts,
  props: { chatId: 0, membersExpanded: false, onToggleMembers: () => {} },
  render: function Render({ form, chatId, membersExpanded, onToggleMembers }) {
    const tUserData = useSignal(initData.user);
    const payee = useStore(form.store, (state) => state.values.payee);
    const { data: members, isLoading } = trpc.chat.getMembers.useQuery({
      chatId,
    });

    const userId = tUserData?.id ?? 0;
    const you: Person = {
      id: userId,
      firstName: tUserData?.firstName || "You",
      lastName: tUserData?.lastName,
      username: tUserData?.username,
    };
    const others = (members ?? []).filter(({ id }) => Number(id) !== userId);
    const count = plural(others.length, "member");
    // A picked member stays in view when the list is folded.
    const listed = membersExpanded
      ? others
      : others.filter(({ id }) => String(id) === payee);

    return (
      <PersonRadioSection
        title="Who paid?"
        // It throws your money around, or loves the friend who paid.
        banana={payee === String(userId) ? "cash" : "loving-it"}
        value={payee}
        onValueChange={(id) => form.setFieldValue("payee", id)}
      >
        <PersonRadioCell person={you} isYou />
        <Cell
          tone="primary"
          render={
            <button
              type="button"
              aria-expanded={membersExpanded}
              disabled={others.length === 0}
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                onToggleMembers();
              }}
            />
          }
        >
          <CellMedia>
            {membersExpanded ? <ChevronUp /> : <ChevronDown />}
          </CellMedia>
          <CellContent>
            <CellTitle>
              {isLoading
                ? "Loading members..."
                : others.length === 0
                  ? "You are all alone"
                  : membersExpanded
                    ? `Hide ${count}`
                    : `Select from ${count}`}
            </CellTitle>
          </CellContent>
        </Cell>
        {listed.map((member) => (
          <PersonRadioCell key={String(member.id)} person={member} />
        ))}
      </PersonRadioSection>
    );
  },
});

export default PayeeFormStep;
