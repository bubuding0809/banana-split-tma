# Transaction drawers implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Expense, Recurring, Payment and Transfer drawers one clean layout that answers "what, who, how much" before the breakdown.

**Architecture:** Small shared parts (summary, two-half card, split list) that the four drawers put together. The split drawings move out of the expense form so both can use them. Which words the Expense card shows is a pure function with its own tests.

**Tech stack:** React, TypeScript, Tailwind v4, `@repo/ui`, Vitest with Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-transaction-drawers-design.md`. Mockups are in the deck next to it.

## Global constraints

- Branch `feat/transaction-drawers` from the latest `origin/main`, in the main workspace (no worktree: the user's dev setup runs there). Leave the unrelated uncommitted files alone.
- Only `apps/web` changes. No API, database, CLI, MCP or `packages/ui` change.
- `@repo/ui` components and tokens only. No inline theme colours, no `any`.
- Money math through `@/utils/financial`; dates through `formatExpenseDate`.
- Exact words: "Paid by", "Your share", "You lent", "You lend", "Not involved", "Repeats", "Next", "Ends", "Manage schedule", "Note", "Owed by", "Owed to", "Since", "Starts".
- Deleting keeps its confirmation text, `tossRow` and balance refresh.
- The expense form looks and moves as before.
- Paths below are under `apps/web/src/components/features` unless they start with `apps/`.
- Test: `pnpm --filter web test <file>`. Types: `pnpm --filter web check-types`.

## Review focus

1. You paid but aren't in the split: "You lent" the whole amount. (Task 2)
2. The payer left the group: the card shows their saved name, not "User 123". (Task 4)
3. The schedule ends before the next date: "Ends" replaces "Next", and the date shows once. (Task 3)
4. A recurring expense that hasn't started: "Starts 27 Jan 2027", not "Since". (Task 5)
5. A recurring expense with an uneven split: names without amounts, never "0.00". (Task 5)

---

### Task 1: Share the split drawings and names

**Files:**
- Create: `Expense/SplitPicture.tsx`, `Expense/splitModes.ts`
- Modify: `Expense/SplitModePicker.tsx`, `Expense/EditRecurringSchedulePage.tsx`, `apps/web/src/index.css`
- Test: `Expense/SplitPicture.test.tsx`

**Interfaces, produces:**
- `SPLIT_LABEL: Record<SplitModeType, string>`: EQUAL "Split equally", SHARES "Split by shares", EXACT "Split exactly", PERCENTAGE "Split by percentage"
- `SplitPicture({ mode, opens, className }: { mode: SplitModeType; opens: "when-checked" | "on-mount"; className?: string })`, which returns the `<svg aria-hidden>`

- [ ] **Step 1: Write the failing tests**
  - EQUAL draws 4 slices, SHARES 3, EXACT 7 coins: count `[data-loose]` elements.
  - PERCENTAGE renders the same markup as SHARES.
  - `opens="on-mount"` puts `motion-safe:animate-come-apart` on every loose piece. `"when-checked"` puts it on none.
  - The svg has `aria-hidden`.
- [ ] **Step 2: Run them.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Move `LOOSE`, `to`, `Pizza` and `Coins` out of `SplitModePicker` unchanged, and add `data-loose` to each piece.
  - `when-checked` keeps today's `LOOSE` classes.
  - `on-mount` rests at `translate-x-(--x) translate-y-(--y)` and adds the animation. In `index.css`: `--animate-come-apart: come-apart 0.5s 0.45s cubic-bezier(0.2, 1.7, 0.4, 1) backwards`, with `@keyframes come-apart { from { translate: 0 0; } }`.
- [ ] **Step 4: Use them.** `SplitModePicker` renders `<SplitPicture opens="when-checked">`. `EditRecurringSchedulePage` drops its own `SPLIT_MODES` for `SPLIT_LABEL`, so its "Equal split" becomes "Split equally".
- [ ] **Step 5: Run** the new test, `ExpensePages.test.tsx` and check-types. Expected: PASS.
- [ ] **Step 6: Commit** `refactor(web): ♻️ share the split pictures`

### Task 2: What an expense means for you

**Files:** Create `Chat/expenseStake.ts`. Test: `Chat/expenseStake.test.ts`.

**Interfaces, produces:**

```ts
export type Stake =
  | { label: "Your share" | "You lent"; amount: number }
  | { label: "Not involved" };
export const expenseStake: (
  expense: { payerId: number; amount: number; shares: { userId: number; amount: number }[] },
  userId: number
) => Stake;
```

- [ ] **Step 1: Write the failing test**, with `userId` 1, `amount` 60 and shares of 20 each:

| payerId | shares | Result |
|---|---|---|
| 2 | 1, 2, 3 | Your share, 20 |
| 1 | 1, 2, 3 | You lent, 40 |
| 1 | 2, 3 (30 each) | You lent, 60 |
| 1 | 1 only (60) | Your share, 60 |
| 2 | 2, 3 (30 each) | Not involved |
| 1 | 0.1 and 0.2 for two others | You lent, exactly 0.3 |

- [ ] **Step 2: Run.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement** with `sumDecimals` and `isSignificantAmount`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): ✨ work out what an expense means for you`

### Task 3: Shared drawer parts

**Files:**
- Modify: `Chat/TransactionDetailsParts.tsx`, `Expense/RecurringExpenseCell.tsx`
- Create: `Expense/ScheduleCard.tsx`
- Test: `Chat/TransactionDetailsParts.test.tsx`, `Expense/ScheduleCard.test.tsx`

**Interfaces, consumes:** `SplitPicture`, `SPLIT_LABEL` (Task 1).

**Interfaces, produces:**
- `DetailsSummary({ picture, title, amount, caption }: { picture: ReactNode; title: string; amount?: string; caption: string })`
- `HalvesCard({ children }: { children: ReactNode })`: one or two halves with a line between them
- `Half({ label, media, children }: { label?: string; media?: ReactNode; children: ReactNode })`
- `PersonHalf({ label, chatId, userId }: { label: string; chatId: number; userId: number })`
- `SplitList({ chatId, mode, people }: { chatId: number; mode: SplitModeType; people: { userId: number; amount?: string }[] })`
- `NoteCard({ children }: { children: string })`
- `Schedule = { frequency; interval; weekdays; anchorDate: Date; endDate: Date | null }`
- `ScheduleCard({ schedule, onManage }: { schedule: Schedule; onManage?: () => void })`
- `repeatLabel(schedule: Pick<Schedule, "frequency" | "interval">): string`, moved out of `RecurringExpenseCell`, which now imports it

Keep the old parts for now. Tasks 4 to 6 stop using them.

- [ ] **Step 1: Write the failing tests**
  - `SplitList`: first row reads "Split equally" and "3 people"; one person gives "1 person"; people keep the order given; without `amount` a row shows the name and no digits.
  - `PersonHalf`: shows "You" for yourself, and a skeleton while the name loads.
  - `ScheduleCard`, clock fixed at 2026-12-28:
    - monthly from 2026-12-27: "Repeats", "Monthly", "Next", "27 Jan 2027", and no "Ends"
    - every 2 weeks on MON and FRI: "Every 2 weeks" and "Mon, Fri"
    - monthly with an end date of 2027-06-27: both "Next" and "Ends"
    - monthly with an end date of 2027-01-10: "Ends" once, and no "Next"
    - "Manage schedule" is a button only when `onManage` is given
- [ ] **Step 2: Run.** Expected: FAIL, not exported.
- [ ] **Step 3: Implement.**
  - Summary: centred; title `text-heading font-semibold wrap-anywhere`; amount `text-hero font-bold tabular-nums wrap-anywhere`; caption `text-callout text-muted-foreground`.
  - Cards: `mx-4 mb-3 rounded-card bg-card`, halves in `grid-cols-2`, or one column for a single half. Labels `text-footnote text-muted-foreground`, values `font-semibold`.
  - `SplitList` uses `Section` and `Cell`, with `<SplitPicture opens="on-mount" className="size-9">` in the avatar column.
  - The next date comes from `nextUpcomingOccurrence(anchorDate, schedule)`.
- [ ] **Step 4: Run** both tests and check-types. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): ✨ shared parts for the transaction drawers`

### Task 4: Expense drawer

**Files:** Modify `Chat/ExpenseDetailsModal.tsx`, `Chat/ChatTransactionTab.test.tsx`. Test: create `Chat/ExpenseDetailsModal.test.tsx`.

**Interfaces, consumes:** everything from Tasks 1 to 3. The drawer's props don't change.

- [ ] **Step 1: Write the failing tests**
  - Alex paid SGD 60 for three: "Paid by", "Alex", "Your share", and a caption of the category and date. No "You owe" anywhere.
  - You paid for three: "You lent" with 40.00. You are not in it: "Not involved".
  - You're the first person in the split list.
  - Telegram doesn't know the payer: their saved name from `chat.getChat` shows.
  - `recurringTemplateId` with status ACTIVE shows "Manage schedule", which goes to `/chat/$chatId/edit-recurring/$templateId`. ENDED shows "From a recurring schedule that ended on". CANCELED and still loading show neither.
- [ ] **Step 2: Run.** Expected: FAIL on "Paid by".
- [ ] **Step 3: Rebuild the body** in this order: `DetailsSummary`, `HalvesCard` with `PersonHalf` and the stake, `SplitList`, schedule. `expense.recurring.get` returns raw data, so pass it through `toRecurringTemplate` first. Leave the footer and the delete mutation as they are.
- [ ] **Step 4: Update** the two "You owe" checks in `ChatTransactionTab.test.tsx` to "Your share", keeping their currency checks.
- [ ] **Step 5: Run** both test files. Expected: PASS.
- [ ] **Step 6: Commit** `feat(web): ✨ a cleaner expense drawer`

### Task 5: Recurring drawer

**Files:** Modify `Expense/RecurringExpenseDetailsModal.tsx` and its test. Delete `Expense/ScheduleCells.tsx`.

**Interfaces, consumes:** Task 3's parts. The drawer's props don't change.

- [ ] **Step 1: Rewrite the heading tests.** Keep the edit and delete test as it is.
  - Equal split of 200 between you and the payer: "Repeats", "Weekly", "Mon, Fri", "Paid by", "Your share", and 100.00 for each person.
  - You pay: "You lend" with 100.00.
  - SHARES: both names, "Split by shares", no "Your share", and the total is the only amount.
  - Started in the past: "Since 25 Apr 2026". Starting later: "Starts", with that date.
- [ ] **Step 2: Run.** Expected: FAIL on "Repeats".
- [ ] **Step 3: Rebuild the body**: `DetailsSummary`, `ScheduleCard`, `HalvesCard`, `SplitList`. For EQUAL, build even shares and call `expenseStake`, showing "You lent" as "You lend". For other modes, only the `PersonHalf`.
- [ ] **Step 4: Delete** `ScheduleCells.tsx`. `git grep ScheduleCells apps/web` should print nothing.
- [ ] **Step 5: Run** the test and check-types. Expected: PASS.
- [ ] **Step 6: Commit** `feat(web): ✨ a cleaner recurring drawer`

### Task 6: Payment and Transfer drawers

**Files:** Modify `Chat/SettlementDetailsModal.tsx`, `Chat/TransferDetailsModal.tsx`, `Chat/TransactionDetailsParts.tsx`. Test: create `Chat/SettlementDetailsModal.test.tsx`, `Chat/TransferDetailsModal.test.tsx`.

**Interfaces, consumes:** `DetailsSummary`, `HalvesCard`, `PersonHalf`, `NoteCard` (Task 3), `MovePicture`.

- [ ] **Step 1: Write the failing tests**
  - Payment title: "Alex paid you", "You paid Alex", "Alex paid Sam". The amount appears once. "Note" shows only with a description.
  - Transfer: "Moved to Housemates", "Owed by" with the debtor, "Owed to" with the creditor, the amount once, and "Note" only with a description.
  - Transfer delete still says "This reverses the transfer in both groups."
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Rebuild both bodies.**
  - Payment's picture is two 64px `MemberAvatar`s with a lucide `ArrowRight` between them.
  - Transfer passes `MovePicture phase="landed"` as the picture and leaves out `amount`, since the picture already shows it.
- [ ] **Step 4: Remove** `StatusPill`, `TextSection`, `Total`, `InfoCell` and `MemberAmountCell` if nothing uses them. Keep `DeleteTransactionButton` and `useInvalidateChatBalances`.
- [ ] **Step 5: Run** `pnpm --filter web test`, `pnpm --filter web check-types` and `pnpm --filter web lint`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(web): ✨ cleaner payment and transfer drawers`

### Task 7: Try it for real

- [ ] **Step 1:** Start Postgres and `pnpm dev:tunnel`, and check that the API, web app and bot are up.
- [ ] **Step 2:** Compare each drawer with the mockups, light and dark: a long name, an IDR amount in the millions, 10 or more people, reduced motion, and the split form for changes.
- [ ] **Step 3:** Push and open a PR. Don't turn on auto-merge.
- [ ] **Step 4:** The user tests in Telegram, one step at a time. Merge only after they say so.

## Left as is

`apps/ui-gallery` has its own hand-made copies of these drawers. They will show the old layout until someone updates them.
