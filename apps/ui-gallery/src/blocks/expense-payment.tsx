import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { PEOPLE } from "./data";
import {
  AmountSection,
  DetailsSection,
  PersonRadioCell,
  PersonRadioSection,
  StepPage,
} from "./expense-fields";
import {
  BASE_CURRENCY,
  createStore,
  minorToInput,
  type Store,
  str,
  todayKey,
  toMinor,
  useStore,
} from "./expense-lib";
import { NativeButtons, type Params, useNav } from "./shell";

type Direction = "paid" | "received";
interface Payment {
  amount: string;
  currency: string;
  description: string;
  date: string;
  direction: Direction;
  who: string;
  tried: number;
}
const blank = (): Payment => ({
  amount: "",
  currency: BASE_CURRENCY,
  description: "",
  date: todayKey(),
  direction: "paid",
  who: "",
  tried: 0,
});

/*
 * A payment prefilled from someone's balance starts fresh. An empty one
 * resumes the saved draft.
 */
let savedDraft: Store<Payment> | null = null;
const prefilledDrafts = new WeakMap<Params, Store<Payment>>();
const draftFor = (params: Params) => {
  if (params.draft) return params.draft as Store<Payment>;
  const id = params.counterpartyId ?? params.id;
  const who = PEOPLE.find((person) => person.id === id)?.id;
  const amount = Number(params.amount) || 0;
  if (!who && !amount) return (savedDraft ??= createStore(blank()));

  const existing = prefilledDrafts.get(params);
  if (existing) return existing;
  const currency = str(params.currency) ?? BASE_CURRENCY;
  const draft = createStore<Payment>({
    ...blank(),
    currency,
    who: who ?? "",
    direction: params.direction === "received" ? "received" : "paid",
    amount: amount
      ? minorToInput(Math.abs(toMinor(amount, currency)), currency)
      : "",
  });
  prefilledDrafts.set(params, draft);
  return draft;
};

const DIRECTIONS = {
  paid: { tab: "I paid", title: "Paid to?" },
  received: { tab: "I received", title: "Received from?" },
};

export const RecordPayment = ({ params }: { params: Params }) => {
  const [store] = useState(() => draftFor(params));
  const draft = useStore(store);
  const step = Number(params.step ?? 0);
  const { push, back } = useNav();
  const snackbar = useSnackbar();
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const tried = draft.tried > 0;
  const amountError =
    toMinor(draft.amount, draft.currency) > 0 && !draft.amount.endsWith(".")
      ? null
      : "An amount is required";
  const descriptionError = draft.description.trim()
    ? null
    : "A Description is required";
  const dateError = !draft.date
    ? "A date is required"
    : draft.date > todayKey()
      ? "Date cannot be in the future"
      : null;

  const submitDetails = (event: FormEvent) => {
    event.preventDefault();
    if (step !== 0) return;
    store.set({ tried: draft.tried + 1 });
    if (!amountError && !descriptionError && !dateError)
      push("record-payment", { draft: store, step: 1 });
  };
  const save = () => {
    if (!draft.who) {
      snackbar.show({
        title: "Pick a member first. Choose who you paid or who paid you.",
      });
      return;
    }
    setSaving(true);
    timer.current = setTimeout(() => {
      if (store === savedDraft) savedDraft = null;
      back();
      back();
      snackbar.show({ title: "Payment recorded" });
    }, 600);
  };

  return (
    <form noValidate onSubmit={submitDetails}>
      <StepPage steps={["Amount", "Who"]} current={step}>
        {step === 0 ? (
          <>
            <AmountSection
              amount={draft.amount}
              currency={draft.currency}
              error={tried && amountError}
              focusError={amountError ? draft.tried : 0}
              onChange={(value) => store.set(value)}
            />
            <DetailsSection
              description={draft.description}
              date={draft.date}
              placeholder="e.g. Concert tickets"
              descriptionError={tried && descriptionError}
              otherErrors={[tried && dateError]}
              focusError={!amountError && descriptionError ? draft.tried : 0}
              onChange={(value) => store.set(value)}
            />
          </>
        ) : (
          <>
            <Tabs
              value={draft.direction}
              onValueChange={(value) =>
                store.set({ direction: value as Direction })
              }
            >
              <TabsList className="mx-(--page-x) mb-6" aria-label="Direction">
                {Object.entries(DIRECTIONS).map(([value, { tab }]) => (
                  <TabsTrigger key={value} value={value}>
                    {tab}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <PersonRadioSection
              title={DIRECTIONS[draft.direction].title}
              value={draft.who}
              onValueChange={(who) => store.set({ who })}
            >
              {PEOPLE.map((person) => (
                <PersonRadioCell key={person.id} person={person} />
              ))}
            </PersonRadioSection>
          </>
        )}
      </StepPage>
      <NativeButtons>
        {step === 0 ? (
          <Button type="submit">Next »</Button>
        ) : (
          <>
            {!saving && (
              <Button variant="secondary" onClick={back}>
                « Back
              </Button>
            )}
            <Button variant="success" loading={saving} onClick={save}>
              {saving ? "Saving" : "Record payment"}
            </Button>
          </>
        )}
      </NativeButtons>
    </form>
  );
};
