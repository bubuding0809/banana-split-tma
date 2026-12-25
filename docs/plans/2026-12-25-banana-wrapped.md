# Banana Wrapped, first version

A look back at a person's year: one fact per screen, then a receipt to share.
Opens at `/wrapped`, from a row on the personal page in December and January.

## What the data allows

Counts are from production on 25 December 2026. 163 people had at least one
share in 2026 (median 13), and 131 had five or more, private chats included.

| Fact                     | Possible    | Notes                                                                                      |
| ------------------------ | ----------- | ------------------------------------------------------------------------------------------ |
| Total, bills, people     | Yes         | No share lacks an amount                                                                   |
| Busiest month            | Yes         | Local time of the group; no group has set one, so Singapore                                |
| Biggest bill             | Yes         | Recurring bills left out, or it would be the rent                                          |
| Top group, top person    | Yes         | By number of bills together                                                                |
| Who fronted              | Yes         | Share of money paid against share used, in the group where they differ most                |
| Top category             | Mostly      | 79% of 2026 bills have one, 14% of 2025. Hidden if under half of a person's bills do       |
| Time to pay back         | Derived     | Settlements do not name bills. Payments go to the oldest debts first                       |
| Compared with last year  | Limited     | Data starts 28 June 2025, so same months only. About 27 people have enough on both sides   |
| Compared with friends    | Yes         | Used when last year is too short. Average of at least two others in the top group          |
| Amounts in one currency  | Approximate | 12 currencies in use. Only current rates are kept, so old bills use today's rate           |
| Time of day              | No          | Times cluster at midnight, because the form picks a day                                    |

## Choices

- **Groups only.** Private chats hold 1,066 of the 2026 expenses, all of them
  personal. They are not split, and people may not expect to see them here.
- **No amounts on the receipt** unless the person switches them on.
- **A missing fact has no screen.** Under five bills there is no story at all.
- **Paying back** uses the time until half of the money was returned. While most
  of it is still open, the screen is left out, so one fast payment cannot hide
  a pile of debts.
- **The receipt is drawn on a canvas**, so what people see is the exact picture
  they send. It uses the system share sheet, or else asks to hold the picture.

## Where it is

- `packages/trpc/src/routers/wrapped`: `buildWrapped.ts` and `settleSpeed.ts`
  hold the calculations and need no database. `season.ts` picks the year.
- `apps/web/src/components/features/Wrapped`: `wrappedCopy.ts` has every
  sentence, `receiptImage.ts` draws the receipt.

## Next

- Test sharing on real phones. Telegram on Android may lack the share sheet; if
  so, let the bot send the picture as a message, which also allows forwarding.
- Telegram Stories need the picture at a public address.
- A group version, and a message from the bot when it opens.
