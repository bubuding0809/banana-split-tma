import { Decimal } from "decimal.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DUST = 0.01;

export interface LedgerExpense {
  date: Date;
  payerId: number;
  shares: { userId: number; amount: Decimal }[];
}

/** Money that reached somebody. `isPayment` is false for a moved debt. */
export interface LedgerPayment {
  date: Date;
  senderId: number;
  receiverId: number;
  amount: Decimal;
  isPayment: boolean;
}

/** Part of a debt, and how long it waited. Infinity while it is still open. */
export interface Wait {
  userId: number;
  billDate: Date;
  amount: Decimal;
  days: number;
}

interface Lot {
  date: Date;
  left: Decimal;
  isBill: boolean;
}

/**
 * How long debts waited to be paid back, in one chat and one currency.
 *
 * A settlement does not say which bills it is for, so each person's payments
 * go to their oldest debts first. It does not matter who received the money:
 * with simplified debts that is often not who paid the bill. Debts that went
 * away because the person paid the next bill are left out, as nobody settled.
 */
export function settlementWaits(
  expenses: LedgerExpense[],
  payments: LedgerPayment[]
): Wait[] {
  const waits: Wait[] = [];
  const people = new Map<number, { credit: Decimal; lots: Lot[] }>();
  const person = (id: number) => {
    let entry = people.get(id);
    if (!entry) people.set(id, (entry = { credit: new Decimal(0), lots: [] }));
    return entry;
  };

  const owe = (id: number, amount: Decimal, date: Date, isBill: boolean) => {
    const entry = person(id);
    const covered = Decimal.min(entry.credit, amount);
    entry.credit = entry.credit.minus(covered);
    const left = amount.minus(covered);
    if (left.gte(DUST)) entry.lots.push({ date, left, isBill });
  };
  const pay = (id: number, amount: Decimal, date: Date, settles: boolean) => {
    const entry = person(id);
    let left = amount;
    while (left.gt(0) && entry.lots.length > 0) {
      const lot = entry.lots[0]!;
      const part = Decimal.min(lot.left, left);
      left = left.minus(part);
      lot.left = lot.left.minus(part);
      if (settles && lot.isBill) {
        const days = Math.floor((date.getTime() - lot.date.getTime()) / DAY_MS);
        waits.push({ userId: id, billDate: lot.date, amount: part, days });
      }
      if (lot.left.lt(DUST)) entry.lots.shift();
    }
    entry.credit = entry.credit.plus(left);
  };

  const events = [
    ...expenses.map((expense) => ({ date: expense.date, expense })),
    ...payments.map((payment) => ({ date: payment.date, payment })),
  ].sort(
    (a, b) =>
      a.date.getTime() - b.date.getTime() ||
      // A bill comes before the payment for it.
      Number("payment" in a) - Number("payment" in b)
  );

  for (const event of events) {
    if ("expense" in event) {
      const { payerId, shares, date } = event.expense;
      for (const { userId, amount } of shares) {
        if (userId === payerId) continue;
        owe(userId, amount, date, true);
        pay(payerId, amount, date, false);
      }
    } else {
      const { senderId, receiverId, amount, date, isPayment } = event.payment;
      pay(senderId, amount, date, isPayment);
      owe(receiverId, amount, date, false);
    }
  }

  for (const [userId, { lots }] of people)
    for (const lot of lots)
      if (lot.isBill)
        waits.push({
          userId,
          billDate: lot.date,
          amount: lot.left,
          days: Infinity,
        });
  return waits;
}

/**
 * Days until half of the money was paid back. Null when half of it still is
 * not: without that, one quick payment would hide a pile of open debts.
 */
export function typicalWait(
  waits: { amount: Decimal; days: number }[]
): number | null {
  const sorted = [...waits].sort((a, b) =>
    a.days === b.days ? 0 : a.days - b.days
  );
  const total = sorted.reduce((sum, w) => sum.plus(w.amount), new Decimal(0));
  let seen = new Decimal(0);
  for (const { amount, days } of sorted) {
    seen = seen.plus(amount);
    if (seen.times(2).gte(total)) return days === Infinity ? null : days;
  }
  return null;
}
