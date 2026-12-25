# Banana Wrapped

A look back at a person's year: a few facts, what Banana can do for just you,
and a picture to share. A banana on each screen, holding paper.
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
4. `storyOf` puts the screens in order and leaves out what there is no data
   for, so people see 9 to 13 of them:
   - the cover asks what kind of bill logger they are;
   - facts: who owed them most, quickest and slowest to pay back, their person,
     top categories;
   - what Banana learned this year (`NEW_THIS_YEAR`, to write again each
     December), and their own page;
   - what they have not used yet (`getNews.ts`): charts or bills that repeat,
     and connecting Claude. After a few seconds an animated phone shows the way
     there (`featureSteps.tsx`). Its labels are copied from the real screens, so
     check them when those change;
   - the answer, by peeling a banana, as a picture to share;
   - their balances as they are at that moment, adding the bot to a group, and
     logging for themselves.
5. The pictures to share are drawn on the phone and never uploaded.
6. The bananas are Lottie files in our storage (`assets/lottie`). A screen works
   without them. Two stills are in the package, for the pictures.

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

**New Year reminder…** lists who has open balances at that moment, by the same
rules as the personal page. It never goes out by itself: tick people, press send
and confirm. The server refuses outside January, and skips who has it already or
settled up in the meantime.

## Privacy

- The row has ids of friends and groups, never names. Names are looked up when
  the owner opens it, and only for people in a group with them at that moment.
- In the app, only a session with Telegram's signed data can read a row. Access tokens and
  the agent cannot.
- Admins can open anybody's deck to check it, debts and personal spending
  included. Every look is logged as `admin.wrap.previewed`.
- Ranks are "top X%", among at least 50 people, and shown only up to 50%.
- The pictures to share have the person's own counts and categories. No names, no
  debts, no amounts. Screens with a friend or a debt have no Share button.

## The numbers

- **Test groups** (`DEV-BOX…`, or "test" as a word in the title) are left out.
- **Logged** is what the person typed in, personal expenses too. Recurring ones
  log themselves and are counted apart.
- **Last year** is compared over the same months only. The data starts on 28
  June 2025, so a plain "3× last year" would mostly measure that.
- **Owed the most** is the highest amount one person owed another at the end of
  any day this year, as the app showed it then: simplified in groups that
  simplify debts, and netted over groups and currencies. Debts within a day are
  left out, because simplifying shuffles names while a dinner is typed in.
- **Quickest and slowest** put each payment towards the oldest money its sender
  still owed, and average the wait by amount. So a busy group that never gets to
  zero does not make everybody slow. With simplified debts that is what the
  sender owed the group, and the payment counts for whoever got it. A debt moved
  to another group keeps its age. Being quickest takes two payments, and slowest
  at least three days. Somebody who never paid is not in it.
- **Where it went** is the person's own share by category, personal expenses
  too, in whole percents.
- **Currencies** use today's rates, because older ones are not kept.

## Where it is

- `packages/trpc/src/routers/wrapped`: `computeWraps.ts` and `debts.ts` hold
  the calculations and need no database.
- `packages/wrapped`: the deck, for the app and the admin site. `wrappedCopy.ts`
  has every sentence, `scenes.tsx` the screens, and `shareCard.ts` draws the
  pictures.
- `apps/web/src/components/features/Wrapped` and
  `apps/admin/src/components/wrapped`: the pages around it.
