import { Decimal } from "decimal.js";

/** Money that is owed, in one unit for the whole group. Below is rounding. */
const OPEN = 1;
/**
 * A tab also counts as paid when this little of it is left. A debt in yen paid
 * in dollars never comes out at exactly zero.
 */
const LEFTOVER = 0.03;

interface Tab {
  since: Date;
  peak: Decimal;
}

export type LedgerEvent = { at: Date } & (
  | {
      kind: "expense";
      payerId: number;
      shares: { userId: number; amount: Decimal }[];
    }
  | {
      /** `isPayment` is false for a debt that moved to or from another group. */
      kind: "payment";
      senderId: number;
      receiverId: number;
      amount: Decimal;
      isPayment: boolean;
    }
);

export interface ClearedTab {
  userId: number;
  from: Date;
  to: Date;
  /** Who the group owed money to when this was paid. */
  owedTo: number[];
}

export interface GroupBalances {
  /** People the group owes money to now, and since when without a break. */
  owed: Map<number, { since: Date; amount: Decimal }>;
  /** Times somebody owed the group and then paid it off. */
  cleared: ClearedTab[];
}

/**
 * Follows what each person owes or is owed by the group as a whole.
 *
 * It never looks at who paid whom. With simplified debts people pay whoever
 * the app tells them to, so a payment from A to B says nothing about what A
 * owed B, and matching the two makes up debts that nobody has.
 */
export function followBalances(events: LedgerEvent[]): GroupBalances {
  const balances = new Map<number, Decimal>();
  const owed = new Map<number, Tab>();
  const owing = new Map<number, Tab>();
  const cleared: ClearedTab[] = [];

  const sorted = [...events].sort(
    (a, b) =>
      a.at.getTime() - b.at.getTime() ||
      // An expense comes before the payment for it.
      Number(a.kind === "payment") - Number(b.kind === "payment")
  );
  for (const event of sorted) {
    const changes = new Map<number, Decimal>();
    const add = (id: number, amount: Decimal) =>
      changes.set(id, (changes.get(id) ?? new Decimal(0)).plus(amount));
    if (event.kind === "expense")
      for (const { userId, amount } of event.shares) {
        add(event.payerId, amount);
        add(userId, amount.neg());
      }
    else {
      add(event.senderId, event.amount);
      add(event.receiverId, event.amount.neg());
    }

    const owedTo = [...owed.keys()];
    for (const [id, change] of changes) {
      const balance = (balances.get(id) ?? new Decimal(0)).plus(change);
      balances.set(id, balance);

      follow(owed, id, balance, event.at);
      const tab = owing.get(id);
      const isOwing = follow(owing, id, balance.neg(), event.at);
      // Owing less because you paid the next dinner is not paying up.
      if (
        tab &&
        !isOwing &&
        event.kind === "payment" &&
        event.isPayment &&
        event.senderId === id
      )
        cleared.push({ userId: id, from: tab.since, to: event.at, owedTo });
    }
  }

  return {
    owed: new Map(
      [...owed].map(([id, { since }]) => [
        id,
        { since, amount: balances.get(id)! },
      ])
    ),
    cleared,
  };
}

/** Opens, updates or closes a tab. Says whether it is open now. */
function follow(
  tabs: Map<number, Tab>,
  id: number,
  amount: Decimal,
  at: Date
): boolean {
  const tab = tabs.get(id);
  const least = Decimal.max(OPEN, tab ? tab.peak.times(LEFTOVER) : 0);
  if (amount.lt(least)) {
    tabs.delete(id);
    return false;
  }
  if (!tab) tabs.set(id, { since: at, peak: amount });
  else if (amount.gt(tab.peak)) tab.peak = amount;
  return true;
}
