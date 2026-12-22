import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  PlusIcon,
  SparklesIcon,
} from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import { category, ME, PEOPLE } from "./data";
import {
  detailsProblems,
  discardAddDraft,
  draftFor,
  type DraftStore,
  splitProblem,
  suggestCategory,
} from "./expense-draft";
import {
  AmountSection,
  ClearableCell,
  DetailsSection,
  EmojiMedia,
  PersonRadioCell,
  PersonRadioSection,
  RepeatCells,
  StepPage,
} from "./expense-fields";
import { minorToInput, str, toMinor, useStore } from "./expense-lib";
import { SplitStep } from "./expense-split";
import { NativeButtons, type Params, useNav } from "./shell";

const STEPS = ["Amount", "Paid by", "Split Mode"];

const AmountStep = ({ store, edit }: { store: DraftStore; edit: boolean }) => {
  const draft = useStore(store);
  const { set } = store;
  const { open, push, back } = useNav();
  const snackbar = useSnackbar();
  const problems = detailsProblems(draft, edit);
  const tried = draft.triedDetails > 0;
  const picked = draft.categoryId ? category(draft.categoryId) : null;

  const openPicker = () => {
    const leaveFor = (screen: string) => () => {
      set({ reopenPicker: true });
      push(screen);
    };
    open("category-picker", {
      selected: draft.categoryId,
      onPick: (id: string) =>
        set({ categoryId: id, categoryTouched: true, autoPicked: false }),
      onCreate: leaveFor("settings-category-new"),
      onOrganize: leaveFor("settings-organize"),
    });
  };
  useEffect(() => {
    // Reads the store, because StrictMode runs this twice with one `draft`.
    if (!store.get().reopenPicker) return;
    set({ reopenPicker: false });
    openPicker();
  });

  const suggest = () =>
    suggestCategory(store, (hit) =>
      snackbar.show({
        title: hit
          ? `Auto-picked ${hit.emoji} ${hit.title}`
          : "Couldn't auto-pick a category",
        action: {
          label: hit ? "Change" : "Pick",
          onClick: () => {
            const { step } = store.get();
            if (step < 0) return;
            for (let i = 0; i < step; i++) back();
            set({ reopenPicker: true });
          },
        },
      })
    );

  const changeAmount = (next: { amount: string; currency: string }) => {
    set({ ...next, badNumber: false });
    // Exact amounts typed in dollars must not keep their cents in yen.
    if (next.currency !== draft.currency && draft.splitMode === "EXACT")
      set({
        splits: Object.fromEntries(
          Object.entries(draft.splits).map(([id, value]) => [
            id,
            minorToInput(toMinor(value, next.currency), next.currency),
          ])
        ),
      });
  };

  return (
    <>
      <AmountSection
        amount={draft.amount}
        currency={draft.currency}
        showConversion
        onChange={changeAmount}
        onBlur={() => set({ badNumber: draft.amount.endsWith(".") })}
        error={
          draft.badNumber
            ? "Amount needs to be a valid number"
            : tried && problems.amount
        }
        focusError={problems.amount || draft.badNumber ? draft.triedDetails : 0}
      />
      <DetailsSection
        description={draft.description}
        date={draft.date}
        placeholder="e.g. Supper at Paradise Biryani"
        descriptionError={tried && problems.description}
        otherErrors={[
          tried && problems.date,
          (tried || draft.recurrenceTouched) && problems.recurrence,
        ]}
        focusError={
          !problems.amount && !draft.badNumber && problems.description
            ? draft.triedDetails
            : 0
        }
        onChange={(value) => {
          set(value);
          if ("description" in value && !edit) suggest();
        }}
      >
        {!edit && (
          <RepeatCells
            value={draft.recurrence}
            startDate={draft.date}
            onChange={(recurrence) =>
              set({ recurrence, recurrenceTouched: true })
            }
          />
        )}
      </DetailsSection>
      <Section>
        <SectionHeader>Category</SectionHeader>
        <SectionContent>
          <ClearableCell
            tone={picked ? undefined : "primary"}
            onClick={openPicker}
            clearLabel="Clear category"
            onClear={
              picked
                ? () =>
                    set({
                      categoryId: null,
                      categoryTouched: true,
                      autoPicked: false,
                    })
                : undefined
            }
          >
            {picked ? (
              <EmojiMedia>{picked.emoji}</EmojiMedia>
            ) : (
              <CellMedia>
                <PlusIcon strokeWidth={1.8} />
              </CellMedia>
            )}
            <CellContent>
              <CellTitle>{picked?.title ?? "Pick a category"}</CellTitle>
            </CellContent>
            {draft.suggesting && (
              <CellAction>
                <Spinner
                  className="size-5"
                  aria-label="Suggesting a category"
                />
              </CellAction>
            )}
            {picked && draft.autoPicked && (
              <CellAction>
                <Badge variant="purple" size="label">
                  <SparklesIcon className="size-[13px]" />
                  Auto
                </Badge>
              </CellAction>
            )}
            {!picked && <CellChevron />}
          </ClearableCell>
        </SectionContent>
        {draft.suggesting ? (
          <SectionFooter>Cooking up a category…</SectionFooter>
        ) : (
          picked &&
          draft.autoPicked && (
            <SectionFooter>
              Auto-picked from description. Tap to change.
            </SectionFooter>
          )
        )}
      </Section>
    </>
  );
};

const PayeeStep = ({ store }: { store: DraftStore }) => {
  const { payee, membersExpanded } = useStore(store);
  return (
    <PersonRadioSection
      title="Who paid?"
      value={payee}
      onValueChange={(id) => store.set({ payee: id })}
    >
      <PersonRadioCell person={ME} />
      <Cell
        tone="primary"
        render={<button type="button" aria-expanded={membersExpanded} />}
        onClick={() => store.set({ membersExpanded: !membersExpanded })}
      >
        <CellMedia>
          {membersExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
        </CellMedia>
        <CellContent>
          <CellTitle>
            {membersExpanded
              ? `Hide ${PEOPLE.length} members`
              : `Select from ${PEOPLE.length} members`}
          </CellTitle>
        </CellContent>
      </Cell>
      {membersExpanded &&
        PEOPLE.map((person) => (
          <PersonRadioCell key={person.id} person={person} />
        ))}
    </PersonRadioSection>
  );
};

/** Each step is its own nav entry, so "Back" goes to the previous step. */
const ExpenseForm = ({ params, edit }: { params: Params; edit: boolean }) => {
  const [store] = useState(() => draftFor(params, edit));
  const step = Number(params.step ?? 0);
  const { push, back } = useNav();
  const snackbar = useSnackbar();
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    store.set({ step });
    return () => {
      store.set({ step: -1 });
      clearTimeout(timer.current);
    };
  }, [store, step]);

  const next = () =>
    push(edit ? "edit-expense" : "add-expense", {
      id: str(params.id),
      draft: store,
      step: step + 1,
    });
  const save = () => {
    if (saving) return;
    const draft = store.get();
    if (splitProblem(draft)) {
      store.set({ triedSplit: true });
      return;
    }
    setSaving(true);
    timer.current = setTimeout(() => {
      if (!edit) discardAddDraft();
      for (let i = 0; i <= step; i++) back();
      snackbar.show({
        title: edit
          ? "Expense updated"
          : draft.recurrence.preset === "NONE"
            ? "Expense added"
            : "Recurring expense added",
      });
    }, 600);
  };
  const submitDetails = (event: FormEvent) => {
    event.preventDefault();
    // Later steps save from their button only, not from Enter in a field.
    if (step !== 0) return;
    const draft = store.get();
    const badNumber = draft.amount.endsWith(".");
    store.set({ triedDetails: draft.triedDetails + 1, badNumber });
    const invalid = Object.values(detailsProblems(draft, edit)).some(Boolean);
    if (!invalid && !badNumber) next();
  };

  return (
    <form noValidate onSubmit={submitDetails}>
      <StepPage steps={STEPS} current={step}>
        {step === 0 && <AmountStep store={store} edit={edit} />}
        {step === 1 && <PayeeStep store={store} />}
        {step === 2 && <SplitStep store={store} onSave={save} />}
      </StepPage>
      <NativeButtons>
        {step > 0 && !saving && (
          <Button variant="secondary" onClick={back}>
            « Back
          </Button>
        )}
        {step === 0 && <Button type="submit">Next »</Button>}
        {step === 1 && <Button onClick={next}>Next »</Button>}
        {step === 2 && (
          <Button variant="success" loading={saving} onClick={save}>
            {saving ? "Saving" : edit ? "Update 🚀" : "Save 🚀"}
          </Button>
        )}
      </NativeButtons>
    </form>
  );
};

export const AddExpense = ({ params }: { params: Params }) => (
  <ExpenseForm params={params} edit={false} />
);
export const EditExpense = ({ params }: { params: Params }) => (
  <ExpenseForm params={params} edit />
);
