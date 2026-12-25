import { Decimal } from "decimal.js";
import { resolveCategory, type ChatCategoryRow } from "@repo/categories";
import { convertNativeToBase } from "../../utils/currencyConversion.js";
import { legFor, type TransferLegSource } from "../../utils/transferLegs.js";
import { DEFAULT_TIMEZONE, MIN_BILLS, monthOf, monthStarts } from "./season.js";
import {
  settlementWaits,
  typicalWait,
  type LedgerPayment,
  type Wait,
} from "./settleSpeed.js";

export interface WrappedChat {
  id: number;
  title: string;
  timezone: string | null;
  categories: ChatCategoryRow[];
}
export interface WrappedExpense {
  chatId: number;
  date: Date;
  payerId: number;
  description: string;
  amount: Decimal;
  currency: string;
  categoryId: string | null;
  isRecurring: boolean;
  shares: { userId: number; amount: Decimal }[];
}
export interface WrappedSettlement {
  chatId: number;
  date: Date;
  senderId: number;
  receiverId: number;
  amount: Decimal;
  currency: string;
}
export interface WrappedTransfer extends TransferLegSource {
  date: Date;
  debtorId: number;
  creditorId: number;
}

export interface WrappedInput {
  userId: number;
  year: number;
  now: Date;
  baseCurrency: string;
  /** USD based, as `convertNativeToBase` expects. */
  rates: Record<string, number>;
  /** Groups only. Private chats hold personal spending, which nobody split. */
  chats: WrappedChat[];
  /** Of all time: older ones are needed for last year and for open debts. */
  expenses: WrappedExpense[];
  settlements: WrappedSettlement[];
  transfers: WrappedTransfer[];
}

type Comparison =
  | {
      kind: "lastYear";
      /** The same months of both years, 1 to 12. */
      fromMonth: number;
      toMonth: number;
      current: number;
      previous: number;
    }
  | { kind: "group"; chatTitle: string; mine: number; othersAverage: number };

export interface Wrapped {
  year: number;
  baseCurrency: string;
  /** Set while the year is not over. */
  asOf: Date | null;
  /** Some amounts were converted, at today's rates. */
  isConverted: boolean;
  bills: number;
  people: number;
  groups: number;
  total: { amount: number; comparison: Comparison | null };
  /** Bills per month, January first. */
  months: number[];
  topCategory: {
    emoji: string;
    title: string;
    amount: number;
    percent: number;
  } | null;
  biggestBill: {
    description: string;
    chatTitle: string;
    amount: number;
    myShare: number;
    payerId: number;
  } | null;
  topGroup: { title: string; bills: number };
  topPerson: { userId: number; bills: number } | null;
  /** The group where paying and using were furthest apart. */
  fronted: {
    chatTitle: string;
    paidPercent: number;
    usedPercent: number;
    topPayerId: number;
    topPayerPercent: number;
  } | null;
  settleSpeed: { chatTitle: string; days: number; groupDays: number } | null;
}

/** A bill in the base currency. */
interface Bill extends WrappedExpense {
  rate: Decimal;
  myShare: Decimal;
}

const ZERO = new Decimal(0);
const sum = (amounts: Decimal[]) => amounts.reduce((a, b) => a.plus(b), ZERO);
const cents = (amount: Decimal) => amount.toDecimalPlaces(2).toNumber();
const percent = (part: Decimal.Value, whole: Decimal.Value) =>
  new Decimal(part).div(whole).times(100).round().toNumber();

function groupBy<T, K>(items: T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** The entry with the highest score. The first one wins a tie. */
function best<T>(items: Iterable<T>, score: (item: T) => number): T | null {
  let winner: T | null = null;
  let top = -Infinity;
  for (const item of items) {
    const value = score(item);
    if (value > top) [winner, top] = [item, value];
  }
  return winner;
}

/** Null when the user split fewer than `MIN_BILLS` bills that year. */
export function buildWrapped(input: WrappedInput): Wrapped | null {
  const { userId, year, now, baseCurrency, rates } = input;
  const chats = new Map(input.chats.map((chat) => [chat.id, chat]));
  const titleOf = (chatId: number) => chats.get(chatId)?.title ?? "Unknown";

  const startsCache = new Map<string, Date[]>();
  const startsFor = (chatId: number, ofYear: number) => {
    const timezone = chats.get(chatId)?.timezone?.trim() || DEFAULT_TIMEZONE;
    const key = `${timezone} ${ofYear}`;
    let starts = startsCache.get(key);
    if (!starts) startsCache.set(key, (starts = monthStarts(ofYear, timezone)));
    return starts;
  };
  const monthIn = (ofYear: number, item: { chatId: number; date: Date }) =>
    monthOf(item.date, startsFor(item.chatId, ofYear));

  const rateCache = new Map<string, Decimal | null>();
  const rateOf = (currency: string) => {
    let rate = rateCache.get(currency);
    if (rate === undefined) {
      const value = convertNativeToBase(1, currency, baseCurrency, rates);
      rateCache.set(
        currency,
        (rate = value === null ? null : new Decimal(value))
      );
    }
    return rate;
  };

  // Bills that were split, by anybody in these groups. Without a rate a bill
  // cannot be compared with the others, so it is left out everywhere.
  const split = input.expenses.flatMap((expense): Bill[] => {
    const rate = rateOf(expense.currency);
    const isSplit = expense.shares.some((s) => s.userId !== expense.payerId);
    if (!rate || !isSplit || expense.date > now) return [];
    const mine = expense.shares.find((s) => s.userId === userId);
    return [{ ...expense, rate, myShare: (mine?.amount ?? ZERO).times(rate) }];
  });
  const yearBills = split.filter((bill) => monthIn(year, bill) !== null);
  const mine = yearBills.filter((bill) => bill.myShare.gt(0));
  if (mine.length < MIN_BILLS) return null;

  const total = sum(mine.map((bill) => bill.myShare));

  // Months
  const months = Array.from({ length: 12 }, () => 0);
  for (const bill of mine) months[monthIn(year, bill)! - 1]! += 1;

  // Groups
  const mineByChat = groupBy(mine, (bill) => bill.chatId);
  const [topChatId, topChatBills] = best(mineByChat, ([, b]) => b.length)!;

  // People: anybody who paid for or had a part in the same bill
  const together = new Map<number, number>();
  for (const bill of mine) {
    const others = new Set(bill.shares.map((s) => s.userId)).add(bill.payerId);
    others.delete(userId);
    for (const id of others) together.set(id, (together.get(id) ?? 0) + 1);
  }
  const topPerson = best(together, ([, bills]) => bills);

  // Category. Without one on most bills the winner would mean little.
  const inCategory = groupBy(
    mine.flatMap((bill) => {
      const rows = chats.get(bill.chatId)?.categories ?? [];
      const category = resolveCategory(bill.categoryId, rows);
      return category ? [{ category, amount: bill.myShare }] : [];
    }),
    ({ category }) => category.id
  );
  const categorised = [...inCategory.values()].flat().length;
  inCategory.delete("base:other");
  const topCategory =
    categorised * 2 >= mine.length
      ? best(
          [...inCategory.values()].map((rows) => ({
            category: rows[0]!.category,
            amount: sum(rows.map((row) => row.amount)),
          })),
          ({ amount }) => amount.toNumber()
        )
      : null;

  // Biggest bill. Rent every month is not news.
  const biggest = best(
    mine.filter((bill) => !bill.isRecurring),
    (bill) => bill.amount.times(bill.rate).toNumber()
  );

  return {
    year,
    baseCurrency,
    asOf: now < startsFor(topChatId, year)[12]! ? now : null,
    isConverted: mine.some((bill) => bill.currency !== baseCurrency),
    bills: mine.length,
    people: together.size,
    groups: mineByChat.size,
    total: {
      amount: cents(total),
      comparison:
        compareWithLastYear() ?? compareWithGroup(topChatId, topChatBills),
    },
    months,
    topCategory: topCategory && {
      emoji: topCategory.category.emoji,
      title: topCategory.category.title,
      amount: cents(topCategory.amount),
      percent: percent(topCategory.amount, total),
    },
    biggestBill: biggest && {
      description: biggest.description,
      chatTitle: titleOf(biggest.chatId),
      amount: cents(biggest.amount.times(biggest.rate)),
      myShare: cents(biggest.myShare),
      payerId: biggest.payerId,
    },
    topGroup: { title: titleOf(topChatId), bills: topChatBills.length },
    topPerson: topPerson && { userId: topPerson[0], bills: topPerson[1] },
    fronted: findFronted(),
    settleSpeed: findSettleSpeed(),
  };

  /** The same months in both years, from the user's first full month on. */
  function compareWithLastYear(): Comparison | null {
    const last = year - 1;
    const before = split.filter((bill) => bill.myShare.gt(0));
    const first = best(before, (bill) => -bill.date.getTime());
    if (!first) return null;
    let fromMonth = 1;
    if (first.date >= startsFor(first.chatId, last)[0]!) {
      const month = monthIn(last, first);
      if (month === null) return null;
      fromMonth = month + 1;
    }

    // While the year runs, last year stops at the same day.
    const cutoff = new Date(now);
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    const inWindow = (ofYear: number) =>
      before.filter((bill) => (monthIn(ofYear, bill) ?? 0) >= fromMonth);
    const current = inWindow(year);
    const previous = inWindow(last).filter((bill) => bill.date <= cutoff);
    const running = monthIn(year, { chatId: topChatId, date: now });
    const toMonth = running ?? 12;
    if (toMonth - fromMonth < 2) return null;
    if (current.length < MIN_BILLS || previous.length < MIN_BILLS) return null;
    return {
      kind: "lastYear",
      fromMonth,
      toMonth,
      current: cents(sum(current.map((bill) => bill.myShare))),
      previous: cents(sum(previous.map((bill) => bill.myShare))),
    };
  }

  function compareWithGroup(chatId: number, bills: Bill[]): Comparison | null {
    const used = usage(yearBills.filter((bill) => bill.chatId === chatId)).used;
    used.delete(userId);
    // One other person is not an average.
    if (used.size < 2) return null;
    return {
      kind: "group",
      chatTitle: titleOf(chatId),
      mine: cents(sum(bills.map((bill) => bill.myShare))),
      othersAverage: cents(sum([...used.values()]).div(used.size)),
    };
  }

  function usage(bills: Bill[]) {
    const paid = new Map<number, Decimal>();
    const used = new Map<number, Decimal>();
    const add = (to: Map<number, Decimal>, id: number, amount: Decimal) =>
      to.set(id, (to.get(id) ?? ZERO).plus(amount));
    for (const bill of bills) {
      add(paid, bill.payerId, bill.amount.times(bill.rate));
      for (const share of bill.shares)
        if (share.amount.gt(0))
          add(used, share.userId, share.amount.times(bill.rate));
    }
    return { paid, used };
  }

  function findFronted(): Wrapped["fronted"] {
    const candidates = [...groupBy(yearBills, (bill) => bill.chatId)].flatMap(
      ([chatId, bills]) => {
        if ((mineByChat.get(chatId)?.length ?? 0) < MIN_BILLS) return [];
        const { paid, used } = usage(bills);
        const all = sum([...paid.values()]);
        if (all.lte(0)) return [];
        const [topPayerId, topPaid] = best(paid, ([, a]) => a.toNumber())!;
        return {
          chatTitle: titleOf(chatId),
          paidPercent: percent(paid.get(userId) ?? 0, all),
          usedPercent: percent(used.get(userId) ?? 0, all),
          topPayerId,
          topPayerPercent: percent(topPaid, all),
        };
      }
    );
    return best(candidates, (c) => Math.abs(c.paidPercent - c.usedPercent));
  }

  /** In the group where the user had the most bills to pay back. */
  function findSettleSpeed(): Wrapped["settleSpeed"] {
    const candidates = [...mineByChat.keys()].flatMap((chatId) => {
      const waits = waitsIn(chatId);
      const own = waits.filter((wait) => wait.userId === userId);
      const count = new Set(own.map((w) => w.billDate.getTime())).size;
      const days = typicalWait(own);
      const groupDays = typicalWait(waits.filter((w) => w.userId !== userId));
      if (count < 3 || days === null || groupDays === null) return [];
      return { chatTitle: titleOf(chatId), days, groupDays, count };
    });
    const winner = best(candidates, ({ count }) => count);
    if (!winner) return null;
    const { chatTitle, days, groupDays } = winner;
    return { chatTitle, days, groupDays };
  }

  function waitsIn(chatId: number): Wait[] {
    const inChat = (item: { chatId: number }) => item.chatId === chatId;
    const payments: (LedgerPayment & { currency: string })[] = [
      ...input.settlements
        .filter(inChat)
        .map((settlement) => ({ ...settlement, isPayment: true })),
      ...input.transfers.flatMap((transfer) => {
        const leg = legFor(transfer, chatId);
        if (!leg) return [];
        // The debt leaves the source group and arrives in the target group.
        const leaves = Number(transfer.sourceChatId) === chatId;
        return {
          ...leg,
          date: transfer.date,
          senderId: leaves ? transfer.debtorId : transfer.creditorId,
          receiverId: leaves ? transfer.creditorId : transfer.debtorId,
          isPayment: false,
        };
      }),
    ].filter((payment) => payment.date <= now);
    const paymentsIn = groupBy(payments, (payment) => payment.currency);
    return [...groupBy(split.filter(inChat), (bill) => bill.currency)].flatMap(
      ([currency, bills]) =>
        settlementWaits(bills, paymentsIn.get(currency) ?? [])
          .filter((wait) => monthIn(year, { chatId, date: wait.billDate }))
          .map((wait) => ({
            ...wait,
            amount: wait.amount.times(rateOf(currency)!),
          }))
    );
  }
}
