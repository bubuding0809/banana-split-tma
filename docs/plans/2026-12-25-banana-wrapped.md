# Banana Wrapped

A look back at a person's year: one fact per screen, then a receipt to share.
Opens at `/wrapped`, from the bot's message or from a banner on the personal
page in December and January.

## How it works

1. `admin.wrapGenerate` works out everybody's year in one pass, because the
   percentiles need everybody, and writes one `YearWrap` row a person. Nobody
   sees theirs yet.
2. `admin.wrapSend` releases the rows of the people it is given (`releasedAt`)
   and has the bot tell them, with a button to
   `t.me/<bot>?startapp=wrapped2026`. It is a normal broadcast, so it can be
   edited and retracted on the broadcast page.
3. `wrapped.getMyWrapped` reads the row of the person Telegram signed for.
   Until it is released there is no banner and no story.
4. The receipt is drawn on the phone. The picture is never uploaded.

## Running it

On the admin site, under Wrapped:

1. **Work out numbers.** Tells nobody. Can be repeated, also on 31 December:
   it replaces the numbers, and released ones stay released.
2. **Open a name** to go through that person's deck.
3. **Send** from the deck, or tick people and send to all of them. Start with
   the testers.

Who has the message is skipped, unless you press "Send again" in their deck. Who
never started the bot only gets the banner. The page sends in batches of 50, and
stopping halfway is safe: send again and it carries on.

## Privacy

- The row has ids of friends and groups, never names. Names are looked up when
  the owner opens it, and only for people in a group with them at that moment.
- In the app, only a session with Telegram's signed data can read a row. Access tokens and
  the agent cannot.
- Admins can open anybody's deck to check it, debts and personal spending
  included. Every look is logged as `admin.wrap.previewed`.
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
- `packages/wrapped`: the deck, for the app and the admin site. `wrappedCopy.ts`
  has every sentence, `receiptImage.ts` draws the receipt.
- `apps/web/src/components/features/Wrapped` and
  `apps/admin/src/components/wrapped`: the pages around it.
