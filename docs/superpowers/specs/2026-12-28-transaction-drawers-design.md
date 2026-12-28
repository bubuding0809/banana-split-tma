# Transaction drawers

**Date:** 2026-12-28
**Status:** Approved on 2026-12-28. Nothing is built yet.
**Size:** Small to medium. Four drawers in `apps/web`, no API or database change.
**Mockups:** in the deck next to this file, `2026-12-28-transaction-drawers-deck.html`

## Why

The Expense, Payment, Recurring and Transfer drawers moved to `@repo/ui` on 2026-12-23 but kept their old layout. They should be cleaner and easier to digest, like the newer Simplify, Convert and Move debt drawers.

Today:

- Expense gives almost every fact its own section, with a question as the heading. The split method sits apart from the split.
- Payment shows the same amount three times.
- Recurring nearly copies Expense and shows how often it repeats twice.
- Transfer has the new moving picture with old sections around it.
- "You owe $20" is worked out from that one expense, so it stays after the debt is paid.

## Not in this round

- The Filters drawer.
- Editing a payment. It can only be deleted, as today.
- Working out each person's amount for a recurring expense with an uneven split.
- API, database, CLI or MCP changes.

## Layout

Every drawer reads top to bottom: what it was, who and how much, then the breakdown. Delete and Edit stay in the footer.

### Expense

1. Summary, centred: category emoji, name, total, then a small grey "Food · 27 Dec 2026". Long names wrap.
2. One card in two halves. Left: the payer's avatar, "Paid by" and their name. Right: what it means for you, from the table below.
3. The split list. Its first row is the split picture, the split method and "3 people". You come first, then everyone else.
4. If an active schedule made the expense: a card with "Repeats" and "Next", and a "Manage schedule" row.

| Case | Right half says |
|---|---|
| Someone else paid and you're in the split | Your share, $20.00 |
| You paid and others are in the split | You lent, $40.00 |
| You paid, only for yourself | Your share, with the full amount |
| You're not the payer and not in the split | "Not involved" |

"You lent" is the sum of everyone else's shares, as today. The red and green pills go away.

If the schedule has ended, the line "From a recurring schedule that ended on ..." stays. If it was canceled, nothing shows. Both are as today.

### Recurring

1. Summary, with "Entertainment · Since 27 Dec 2026" as the grey line.
2. Schedule card: "Repeats" and "Next".
3. The "Paid by" card, with "You lend" instead of "You lent".
4. The split list.

"Repeats" uses the labels the list already has: "Monthly", or "Every 2 weeks". Chosen weekdays go under it in grey. If there is an end date, it gets its own "Ends" row; otherwise there is no row. When no date is left before the end, "Next" is replaced by "Ends", as in the list.

For an uneven split, the amounts come from the split that is saved with the schedule (added after the first version). Only when that is missing, the "Paid by" card has one half and the list shows names without amounts.

### Payment

Two avatars with an arrow, then "Alex paid you", "You paid Alex" or "Alex paid Sam", the amount once, and the date. A note gets its own card if there is one.

### Transfer

The moving picture stays and carries the amount. Under it: "Moved to Housemates" and the date. Then one card, "Owed by" and "Owed to", with avatars. A note gets its own card if there is one.

## The split picture

The drawings come from the expense form: a pizza in even slices for Equal, an uneven pizza for Shares, coin piles for Exact. They sit in the avatar column of the first list row.

The slices come apart once when the drawer opens, then stay still. With reduced motion on, they start apart. The picture is decoration, so screen readers skip it and read the split method.

Percentage has no drawing in the form. It uses the Shares pizza with the text "Split by percentage".

## Approaches

| | Approach | Trade-off |
|---|---|---|
| A, picked | Big centred summary, then cards | Easiest to digest. Looks less like Telegram's settings lists. |
| B | Same list style with fewer sections | Smaller change, but nothing stands out. |

Within A, the split picture was also tried beside the list's heading (looked out of place), in a "your share" pill, and over the list's corner. The payer, date and category were also tried as two pills and as labelled rows.

## Building it

- `Chat/TransactionDetailsParts.tsx` gets the shared summary, two-half card and split list. Remove `StatusPill`, `TextSection` and `Total` once nothing uses them. `DeleteTransactionButton` stays; `SnapshotFullPage` uses it too.
- Move the drawings out of `Expense/SplitModePicker.tsx` into their own file, used by the form and the drawers. The form must look and move exactly as before.
- `SPLIT_MODES` is copied in three files. Keep one.
- `nextUpcomingOccurrence` gives the next date. `expense.recurring.get` already returns `anchorDate`.
- Only these drawers render `ScheduleCells`, so the new schedule card replaces it. `RecurringExpenseDetailsModal` also imports `scheduleLabel` from that file.
- Use `@repo/ui` tokens. Anything generic that is missing goes in `packages/ui`, with a version bump.
- Deleting keeps its confirmation, the row toss and the balance refresh. Deep links to a transaction keep working.
- Paths are under `apps/web/src/components/features`.

## Testing

- Component tests for each case in the Expense table, all four split modes, a schedule that is active, ended and canceled, and a payment and transfer seen by each side and by someone else.
- Update `RecurringExpenseDetailsModal.test.tsx`. It checks for the old headings.
- By hand in Telegram, light and dark: long names, large amounts in currencies like IDR, a group of 10 or more, and reduced motion.

## Calls made while writing this

These were not discussed, so check them: the wording for "Not involved" and for paying only for yourself, "Since" on Recurring, where weekdays and the end date go, names without amounts for uneven recurring splits, and the Shares pizza for percentage.
