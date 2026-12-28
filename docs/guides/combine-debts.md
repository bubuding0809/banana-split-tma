# Combine debts: why it is right

Combine debts moves the debts between two people into one group. A **move** takes
an amount that A owes B out of one group and adds the same to another group. The
planner (`packages/trpc/src/utils/combineDebts.ts`) can do nothing else.

## It never gets the money wrong

- **Totals stay.** A move is minus an amount in one group and plus the same
  amount in another, in one currency. What A and B owe each other over all groups
  stays the same, and so does everybody's total.
- **Bystanders stay.** A move changes only what A and B owe in those two groups.
- **Only the same two people.** Your debts with someone are only ever netted with
  your other debts with that person. In a group that simplifies, a moved debt
  could go to somebody else (Clive pays Ting for you). The planner compares all
  debts of a group before and after, and drops a move that changes any other one.
- **Nobody gets more debts.** It takes only steps that leave you with fewer.
- **Undo is exact.** Combining only adds transfers. Undo deletes those same
  transfers, so what is left are the rows from before.

## It is the best, when groups do not simplify

Take two people and one currency. Say they owe each other `n` over all groups.

1. No move changes `n`. When it is not zero, at least one debt must stay.
2. All their debts in one group are one debt, or none when `n` is zero. So that
   is the fewest there can be.
3. It touches nobody else, so the best for each two people is the best for all.
4. The planner does not stop before: as long as two people have more than one
   debt, bringing those together is a gain, and that option is always tried.

They need a group that both are in and that you used in the last 90 days.
Without one, their debts stay where they are. A debt of one cent counts as none.

## It is safe, but not always the best, when groups simplify

There, who owes whom follows from everybody's balance in the group (see
[Simplify debts](./simplify-debts.md)), so moving one debt can change others.
Such a move is not made, so debts with someone can stay in more than one group,
even when mixing people would leave fewer. That is on purpose: the others did
not ask for anything.

Of more than six debts with one person, it tries every combination of six, and
all of them together.

## Two things at the same time

Combine and undo each run in one database transaction. It first takes a lock on
every group that it touches, then reads the balances again, and stops when they
are not what you saw. So:

- A double tap counts once. The second waits for the first, and then stops.
- A failure halfway leaves nothing behind.
- Adding an expense does not take that lock. One saved before the check stops it.
  One saved in the moment after the check counts as added right after: all debts
  are moved, and the new expense stays as its own debt.

## Tests

| File in `packages/trpc/src`                          | What                                                 |
| ---------------------------------------------------- | ---------------------------------------------------- |
| `utils/combineDebts.spec.ts`                         | The rules, one by one                                |
| `routers/debtTransfer/combineDebts.property.spec.ts` | All of the above on random groups, with fast-check   |
| `routers/debtTransfer/combineDebts.db.spec.ts`       | At the same time, on a real Postgres (own step in CI) |

## For agents (CLI and MCP)

`get-combine-plan`, `combine-debts` and `undo-combine-debts` (in MCP with
`banana_` in front) use the same procedures as the app. An agent does not send
moves. It sends the `planId` of the plan that it showed: a hash of the moves and
of the debts before and after. The server makes the plan again, inside the
locked transaction, and only goes on when that has the same id. So an agent
can't change a plan, and can't do another one than the user saw.
