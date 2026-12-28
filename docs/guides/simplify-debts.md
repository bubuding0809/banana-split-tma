# Simplify debts: who pays whom

When a group simplifies, only everybody's balance counts: what they are owed in
total, minus what they owe. Who pays whom is worked out from those balances
(`steadySimplify` in `packages/trpc/src/utils/steadySimplify.ts`).

## The order

1. For each person who owes and each person who is owed, look up how much the
   second ever **covered** for the first in this group: shares in what they paid,
   and debts that were moved in. Paying back does not make it less, and moving a
   debt out does not either.
2. Start with the pair with the largest amount, and let them settle as much as
   both have open. Then the next pair, until nothing is open. When two pairs have
   the same amount, the user ids decide, so it is the same list every time.

It counts in cents. A debt of one cent is not shown, but it does count.

## What that gives

- **Balances are exact.** The payments add up to everybody's balance.
- **Paying a debt changes no other debt.** The same goes for a part of it, and for
  moving it to another group: the pairs keep their order, and the pair that paid
  just has less open. Paying more than the debt, a new expense, or paying
  somebody who is not on your list can still change other debts.
- **You mostly pay people who paid for you.** When you don't, the group page says
  who was between you, if that was one person.
- **Few payments.** Always fewer than there are people with a balance. That is not
  always the fewest possible, and neither was the order from before.

## One calculation

The group page, the page with all groups, reminders, Move and Combine previews,
and the CLI and MCP all go through `simplify`, on the rows from
`loadBalanceChats`. Wrapped 2026 keeps `simplifyDebts`, the order from before, so
a wrap that is made again says the same.

## Going back to the order from before

It is one row in the database, read each time, so it works at once and without a
deploy. No balance changes, only who pays whom.

```sql
INSERT INTO "AppSetting" ("key", "value") VALUES ('simplifyOrder', 'old')
ON CONFLICT ("key") DO UPDATE SET "value" = 'old';

-- And on again:
DELETE FROM "AppSetting" WHERE "key" = 'simplifyOrder';
```

## Tests

| File in `packages/trpc/src`                          | What                                            |
| ---------------------------------------------------- | ----------------------------------------------- |
| `utils/steadySimplify.spec.ts`                       | All of the above on random groups, with fast-check |
| `routers/chat/getSimplifiedDebts.spec.ts`            | The pages agree, and the way back               |
| `routers/debtTransfer/combineDebts.property.spec.ts` | Combine debts, in both orders                   |
