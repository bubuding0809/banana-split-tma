import { Decimal } from "decimal.js";
// The order that the app had in 2026, so a wrap made again says the same.
import { simplifyDebts } from "../../utils/debtSimplification.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const ZERO = new Decimal(0);

/** Money that moves from one person's name to another's in a group. */
export type LedgerEvent = { at: Date; currency: string } & (
  | {
      kind: "expense";
      payerId: number;
      shares: { userId: number; amount: Decimal }[];
    }
  | {
      kind: "payment";
      senderId: number;
      receiverId: number;
      amount: Decimal;
      /** Not a payment, but a debt that moved from one group to another. */
      moved?: { id: string; leaves: boolean };
    }
);

export interface GroupLedger {
  /** Whether the app simplifies the debts of this group. */
  simplify: boolean;
  events: LedgerEvent[];
}

/** The most one person ever owed another, as the app would have shown it. */
export interface Peak {
  debtorId: number;
  creditorId: number;
  amount: Decimal;
  on: Date;
  /** What is left of it now. */
  now: Decimal;
}

/** How long one person's money took to reach another, over all payments. */
export interface Wait {
  senderId: number;
  receiverId: number;
  hours: number;
  payments: number;
}

interface Options {
  /** Peaks and payments count from here up to `to`. */
  from: Date;
  to: Date;
  /** What one of this currency is worth in the common unit. */
  rateOf: (currency: string) => Decimal;
}

const byTime = (a: LedgerEvent, b: LedgerEvent) =>
  a.at.getTime() - b.at.getTime() ||
  // An expense comes before the payment for it, and a debt leaves one group
  // before it arrives in the next.
  rank(a) - rank(b);
const rank = (event: LedgerEvent) =>
  event.kind === "expense" ? 0 : event.moved && !event.moved.leaves ? 2 : 1;

/** Who owes whom after this event: [debtor, creditor, amount]. */
const debtsOf = (event: LedgerEvent): [number, number, Decimal][] =>
  event.kind === "expense"
    ? event.shares
        .filter(({ userId }) => userId !== event.payerId)
        .map(({ userId, amount }) => [userId, event.payerId, amount])
    : // Paying somebody is the same as being owed by them.
      [[event.receiverId, event.senderId, event.amount]];

/**
 * What the app shows people owe each other, followed day by day over all
 * groups. A debt that comes and goes within a day is left out, because with
 * simplified debts those are often just the app shuffling names while a
 * dinner is being typed in.
 */
export function followPeaks(groups: GroupLedger[], options: Options): Peak[] {
  const { from, to, rateOf } = options;
  /** Per pair, lower id first. Positive is what the second owes the first. */
  const totals = new Map<string, Decimal>();
  const peaks = new Map<string, { amount: Decimal; on: Date }>();
  const pair = (debtor: number, creditor: number) =>
    debtor > creditor
      ? ({ key: `${creditor} ${debtor}`, sign: 1 } as const)
      : ({ key: `${debtor} ${creditor}`, sign: -1 } as const);

  const states = groups.map(({ simplify, events }) => ({
    simplify,
    events: events.filter(({ at }) => at <= to).sort(byTime),
    next: 0,
    /** By currency, then by person when simplified, or else by pair. */
    balances: new Map<string, Map<number | string, Decimal>>(),
    shown: new Map<string, Decimal>(),
  }));
  const days = new Set(
    states.flatMap(({ events }) =>
      events.map(({ at }) => Math.floor(at.getTime() / DAY_MS))
    )
  );
  // What was owed when the period began counts too.
  days.add(Math.floor(from.getTime() / DAY_MS));

  for (const day of [...days].sort((a, b) => a - b)) {
    const end = new Date(Math.min((day + 1) * DAY_MS - 1, to.getTime()));
    const touched = new Set<string>();
    for (const state of states) {
      const start = state.next;
      for (; (state.events[state.next]?.at ?? Infinity) <= end; state.next++) {
        const event = state.events[state.next]!;
        let balances = state.balances.get(event.currency);
        if (!balances)
          state.balances.set(event.currency, (balances = new Map()));
        const add = (key: number | string, amount: Decimal) =>
          balances.set(key, (balances.get(key) ?? ZERO).plus(amount));
        for (const [debtor, creditor, amount] of debtsOf(event))
          if (state.simplify) {
            add(debtor, amount.neg());
            add(creditor, amount);
          } else {
            const { key, sign } = pair(debtor, creditor);
            add(key, amount.times(sign));
          }
      }
      if (state.next === start) continue;

      const shown = new Map<string, Decimal>();
      const show = (key: string, amount: Decimal) =>
        shown.set(key, (shown.get(key) ?? ZERO).plus(amount));
      for (const [currency, balances] of state.balances) {
        const rate = rateOf(currency);
        if (state.simplify) {
          const people = new Map<number, number>();
          for (const [id, amount] of balances)
            people.set(Number(id), amount.toNumber());
          for (const debt of simplifyDebts(people)) {
            const { key, sign } = pair(debt.fromUserId, debt.toUserId);
            show(key, rate.times(debt.amount).times(sign));
          }
        } else
          for (const [key, amount] of balances)
            show(String(key), amount.times(rate));
      }
      for (const key of new Set([...shown.keys(), ...state.shown.keys()])) {
        const change = (shown.get(key) ?? ZERO).minus(
          state.shown.get(key) ?? ZERO
        );
        totals.set(key, (totals.get(key) ?? ZERO).plus(change));
        touched.add(key);
      }
      state.shown = shown;
    }
    if (end < from) continue;
    const isFirst = peaks.size === 0;
    for (const key of isFirst ? totals.keys() : touched) {
      const total = totals.get(key)!;
      const [first, second] = key.split(" ");
      const directed = total.gt(0)
        ? `${second} ${first}`
        : `${first} ${second}`;
      const peak = peaks.get(directed);
      if (!total.isZero() && total.abs().gt(peak?.amount ?? 0))
        peaks.set(directed, { amount: total.abs(), on: end });
    }
  }

  return [...peaks].map(([key, { amount, on }]) => {
    const [debtorId, creditorId] = key.split(" ").map(Number) as [
      number,
      number,
    ];
    const { key: pairKey, sign } = pair(debtorId, creditorId);
    const now = Decimal.max(0, (totals.get(pairKey) ?? ZERO).times(sign));
    return { debtorId, creditorId, amount, on, now };
  });
}

/** What somebody owes, oldest first. It is negative when they paid ahead. */
class Tab {
  private lots: { at: Date; left: Decimal }[] = [];
  private ahead = ZERO;

  owe(amount: Decimal, at: Date) {
    const covered = Decimal.min(this.ahead, amount);
    this.ahead = this.ahead.minus(covered);
    const left = amount.minus(covered);
    if (left.lte(0)) return;
    this.lots.push({ at, left });
    // One that moved here can be older than what is here already.
    this.lots.sort((a, b) => a.at.getTime() - b.at.getTime());
  }

  /** Clears the oldest first, and says how long that money was owed. */
  clear(amount: Decimal, at: Date): { paid: Decimal; hours: Decimal } {
    let left = amount;
    let waited = ZERO;
    while (left.gt(0) && this.lots.length) {
      const lot = this.lots[0]!;
      const part = Decimal.min(lot.left, left);
      const hours = (at.getTime() - lot.at.getTime()) / HOUR_MS;
      waited = waited.plus(part.times(hours));
      lot.left = lot.left.minus(part);
      left = left.minus(part);
      if (lot.left.lte(0)) this.lots.shift();
    }
    this.ahead = this.ahead.plus(left);
    const paid = amount.minus(left);
    return { paid, hours: paid.isZero() ? ZERO : waited.div(paid) };
  }
}

/** Less than this, in the common unit, is change left over from rounding. */
const SMALL = 1;

/**
 * How long people take to pay. Each payment goes to the oldest money its
 * sender still owed, so somebody who pays every week is quick even when a
 * busy group never gets to zero.
 *
 * With simplified debts that is what the sender owed the group, because the
 * app tells people to pay somebody else than who paid the bill.
 */
export function followWaits(groups: GroupLedger[], options: Options): Wait[] {
  const { from, to, rateOf } = options;
  const waits = new Map<string, { paid: Decimal; sum: Decimal; n: number }>();
  /** Since when a debt that is on the move was owed. */
  const owedSince = new Map<string, Date>();
  const tabs = new Map<string, Tab>();
  const events = groups
    .flatMap(({ simplify, events }, group) =>
      events.map((event) => ({ simplify, group, event }))
    )
    .sort((a, b) => byTime(a.event, b.event));

  for (const { simplify, group, event } of events) {
    const { at } = event;
    const tab = (debtor: number, creditor: number) => {
      const key = `${group} ${debtor}${simplify ? "" : ` ${creditor}`}`;
      let found = tabs.get(key);
      if (!found) tabs.set(key, (found = new Tab()));
      return found;
    };
    const rate = rateOf(event.currency);
    const moved = event.kind === "payment" ? event.moved : undefined;
    for (const [debtor, creditor, native] of debtsOf(event)) {
      const amount = native.times(rate);
      // The creditor owes that much less, or is owed more.
      const { paid, hours } = tab(creditor, debtor).clear(amount, at);
      if (moved?.leaves)
        owedSince.set(
          moved.id,
          new Date(at.getTime() - hours.toNumber() * HOUR_MS)
        );
      tab(debtor, creditor).owe(amount, owedSince.get(moved?.id ?? "") ?? at);

      if (
        event.kind !== "payment" ||
        moved ||
        at < from ||
        at > to ||
        paid.lt(SMALL)
      )
        continue;
      const key = `${event.senderId} ${event.receiverId}`;
      const wait = waits.get(key) ?? { paid: ZERO, sum: ZERO, n: 0 };
      waits.set(key, {
        paid: wait.paid.plus(paid),
        sum: wait.sum.plus(hours.times(paid)),
        n: wait.n + 1,
      });
    }
  }
  return [...waits].map(([key, { paid, sum, n }]) => {
    const [senderId, receiverId] = key.split(" ").map(Number) as [
      number,
      number,
    ];
    const hours = Math.round(sum.div(paid).toNumber());
    return { senderId, receiverId, hours, payments: n };
  });
}
