import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

import { uuidToNumericId } from "@dko/trpc/src/utils/counterpartyDeepLink";

import { UserPage } from "@/components/features";
import HomeTour from "@/components/features/Spaces/HomeTour";
import { useStartParams } from "@/hooks";

export const searchSchema = z.object({
  // Lands on balances ("groups") by default. Shared expense/snapshot pages
  // navigate back with the group-route tab names, so map those across.
  selectedTab: z
    .preprocess(
      (v) =>
        v === "transaction" ? "personal" : v === "balance" ? "groups" : v,
      z.enum(["groups", "personal"])
    )
    .catch("groups"),
  selectedExpense: z.string().optional(),
  // Set by the cross-group deep link consumer below. UserBalancesTab
  // reads this to auto-open the CounterpartyBalanceSheet on land.
  openCounterpartyId: z.string().optional(),
  // From the bot's message that a friend wants to pay.
  addNumber: z.boolean().optional().catch(undefined),
  // From the bot's message about the new home screen.
  tour: z.boolean().optional().catch(undefined),
  showPayments: z.boolean().catch(true),
  relatedOnly: z.boolean().catch(true),
  sortBy: z.enum(["date", "createdAt"]).catch("date"),
  sortOrder: z.enum(["asc", "desc"]).catch("desc"),
  // Consumed by the aggregation ticker inside ChatTransactionTab. Declared
  // here so the zod validator doesn't strip it on navigate.
  categoryFilters: z.array(z.string()).catch([]),
});

export const Route = createFileRoute("/_tma/chat/")({
  validateSearch: zodValidator(searchSchema),
  component: RouteComponent,
});

function RouteComponent() {
  const startParams = useStartParams();
  const navigate = useNavigate();
  const { tour } = Route.useSearch();

  // Mirror the deep-link consumer in `chat.$chatId.tsx`: when a personal
  // chat deep link (chat_type "p") carries an expense entity, land the
  // user on the personal transactions tab with the modal auto-opened.
  // Without this, a "View Expense" tap from the bot DM lands on the
  // hub but the modal never opens because only the group route consumed
  // entity_type === "e".
  useEffect(() => {
    if (!startParams?.entity_id) return;
    const consumedKey = `deep_link_consumed_${startParams.entity_id}`;
    if (sessionStorage.getItem(consumedKey)) return;

    // Belt-and-braces: only consume on personal deep links. Home.tsx
    // already routes group deep links to `/chat/$chatId`, but if a stale
    // group startParam lingers when the TMA reactivates at `/chat`,
    // we'd otherwise pull a group expense into the personal tab.
    if (startParams.entity_type === "e" && startParams.chat_type === "p") {
      sessionStorage.setItem(consumedKey, "true");
      void navigate({
        to: "/chat",
        search: {
          selectedTab: "personal",
          selectedExpense: startParams.entity_id,
        },
        replace: true,
      });
    }

    // Cross-group counterparty deep link: nudge / settle DM buttons land
    // here with entity_type "c" + entity_id encoded as a fake UUID (see
    // packages/trpc/src/utils/counterpartyDeepLink.ts). Decode back to
    // numeric userId and stash on the URL so UserBalancesTab can
    // auto-open the sheet.
    if (startParams.entity_type === "c" && startParams.chat_type === "p") {
      sessionStorage.setItem(consumedKey, "true");
      const numericId = uuidToNumericId(startParams.entity_id).toString();
      void navigate({
        to: "/chat",
        search: {
          selectedTab: "groups",
          openCounterpartyId: numericId,
        },
        replace: true,
      });
    }

    // Recurring template deep link in a DM. The group equivalent is
    // consumed in `chat.$chatId.tsx`, but lambda-fired recurring expenses
    // created in a private chat (chat_type "p") land here via home.tsx,
    // so the "View Schedule" CTA needs its own consumer or it's dropped.
    // Route to the schedule list keyed by the DM's chat_id with the
    // template's details modal auto-opened.
    if (
      startParams.entity_type === "rt" &&
      startParams.chat_type === "p" &&
      startParams.chat_id
    ) {
      sessionStorage.setItem(consumedKey, "true");
      void navigate({
        to: "/chat/$chatId/recurring-expenses",
        params: { chatId: startParams.chat_id.toString() },
        search: { selectedTemplate: startParams.entity_id },
        replace: true,
      });
    }
  }, [
    startParams?.chat_id,
    startParams?.entity_type,
    startParams?.entity_id,
    startParams?.chat_type,
    navigate,
  ]);

  return (
    <>
      <UserPage />
      {tour && (
        <HomeTour
          onDone={() =>
            void navigate({
              to: "/chat",
              search: (prev) => ({ ...prev, tour: undefined }),
              replace: true,
            })
          }
        />
      )}
    </>
  );
}
