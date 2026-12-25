# Banana Wrapped

A look back at a person's year: one fact per screen, then a receipt to share.
Opens at `/wrapped`, from the bot's message or from a banner on the personal
page in December and January.

## How it works

1. `admin.wrapGenerate` works out everybody's year in one pass, because the
   percentiles need everybody, and writes one `YearWrap` row a person.
2. `wrapped.getMyWrapped` reads the row of the person Telegram signed for.
   No row, no banner and no story.
3. `admin.wrapSend` has the bot tell people, with a button to
   `t.me/<bot>?startapp=wrapped2026`. It is a normal broadcast, so it can be
   edited and retracted on the broadcast page.
4. The receipt is drawn on the phone. The picture is never uploaded.

## Running it

Both endpoints are tRPC mutations that need the admin `x-api-key`, and answer
with counts only.

| Step              | Call             | Input                                  |
| ----------------- | ---------------- | -------------------------------------- |
| Testers only      | `wrapGenerate`   | `{ "to": [<id>, <id>] }`               |
|                   | `wrapSend`       | `{ "to": [<id>, <id>], "dryRun": false }` |
| Everyone          | `wrapGenerate`   | `{ "to": "everyone" }`                 |
| Count first       | `wrapSend`       | `{ "to": "everyone" }`                 |
| Send              | `wrapSend`       | `{ "to": "everyone", "dryRun": false }` |

- `wrapSend` handles 100 people a call. Repeat until `remaining` is 0.
- "everyone" skips whoever was sent this year's message before, the testers too.
- Generating again replaces the rows, so it can be repeated on 31 December.

## Privacy

- The row has ids of friends and groups, never names. Names are looked up when
  the owner opens it, and only for people in a group with them at that moment.
- Only a session with Telegram's signed data can read a row. Access tokens and
  the agent cannot.
- Ranks are "top X%", among at least 50 people, and shown only up to 50%.
- The receipt has the person's own totals. No names, no groups, no debts, and
  amounts only when switched on.

## The numbers

- **Test groups** (`DEV-BOX…`, or "test" as a word in the title) are left out.
- **Logged** is what the person typed in, personal expenses too. Recurring ones
  log themselves and are counted apart.
- **Last year** is compared over the same months only. The data starts on 28
  June 2025, so a plain "3× last year" would mostly measure that.
- **Covered** is the friend's part of bills the person paid. That is not debt.
- **Debts** follow each person's balance with the whole group over time. With
  simplified debts people pay whoever the app says, so a payment from A to B
  says nothing about what A owed B. The long wait therefore names a group, and
  "fastest to pay back" is the time from owing the group until a payment
  cleared it, for people who paid while the group owed the viewer.
- **Peak hour** uses when an expense was typed in. Its date is mostly midnight.
- **Trips** are groups with mostly foreign currency, or a fifth on travel.
- **Currencies** use today's rates, because older ones are not kept.

## Where it is

- `packages/trpc/src/routers/wrapped`: `computeWraps.ts` and `balances.ts` hold
  the calculations and need no database.
- `apps/web/src/components/features/Wrapped`: `wrappedCopy.ts` has every
  sentence, `receiptImage.ts` draws the receipt.
