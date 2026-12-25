import { Decimal } from "decimal.js";
import { resolveCategory, type ChatCategoryRow } from "@repo/categories";
import { convertNativeToBase } from "../../utils/currencyConversion.js";
import { legFor, type TransferLegSource } from "../../utils/transferLegs.js";
import {
  followPeaks,
  followWaits,
  type GroupLedger,
  type LedgerEvent,
} from "./debts.js";
import { DEFAULT_TIMEZONE, monthOf, monthStarts } from "./season.js";
import type { WrapStats } from "./stats.js";

/** Fewer than this do not make a year worth looking back on. */
const MIN_EXPENSES = 5;
/** In a smaller pool "top 3%" would point at a person. */
export const MIN_POOL = 50;
const LIST = 5;
/** Lines on the order slip, and pieces of the bar. */
const CATEGORIES = 4;
/** Everything is added up in this, then shown in the user's own currency. */
const UNIT = "USD";

/** Our own test groups. */
export const isTestChat = (title: string) =>
  /^\s*dev-box/i.test(title) || /\btest(ing)?\b/i.test(title);

export interface WrapData {
  year: number;
  now: Date;
  /** USD based, as `convertNativeToBase` expects. */
  rates: Record<string, number>;
  users: { id: number; baseCurrency: string }[];
  chats: {
    id: number;
    title: string;
    isPrivate: boolean;
    /** `debtSimplificationEnabled` */
    simplify: boolean;
    timezone: string | null;
    categories: ChatCategoryRow[];
  }[];
  expenses: {
    chatId: number;
    date: Date;
    createdAt: Date;
    creatorId: number;
    payerId: number;
    description: string;
    currency: string;
    categoryId: string | null;
    isRecurring: boolean;
    shares: { userId: number; amount: Decimal }[];
  }[];
  settlements: {
    chatId: number;
    date: Date;
    createdAt: Date;
    senderId: number;
    receiverId: number;
    amount: Decimal;
    currency: string;
  }[];
  transfers: (TransferLegSource & {
    createdAt: Date;
    debtorId: number;
    creditorId: number;
  })[];
}

type Chat = WrapData["chats"][number];
interface Expense extends Omit<WrapData["expenses"][number], "shares"> {
  chat: Chat;
  /** Month of this year, or null. */
  month: number | null;
  lastYearMonth: number | null;
  isSplit: boolean;
  shares: Map<number, Decimal>;
  total: Decimal;
}

const ZERO = new Decimal(0);
const sum = (amounts: Iterable<Decimal>) =>
  [...amounts].reduce((a, b) => a.plus(b), ZERO);

function pushTo<K, T>(map: Map<K, T[]>, key: K, item: T) {
  const list = map.get(key);
  if (list) list.push(item);
  else map.set(key, [item]);
}
function tally<T, K>(items: T[], keyOf: (item: T) => K | null): [K, number][] {
  const counts = new Map<K, number>();
  for (const item of items) {
    const key = keyOf(item);
    if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** "Top X%" of everybody who has any. */
export function topPercent(value: number, all: number[]): number | null {
  const pool = all.filter((other) => other > 0);
  if (value <= 0 || pool.length < MIN_POOL) return null;
  const ahead = pool.filter((other) => other > value).length;
  return Math.max(1, Math.ceil(((ahead + 1) / pool.length) * 100));
}

const hourFormat = new Map<string, Intl.DateTimeFormat>();
/** Hour and weekday on the user's clock. */
function clock(date: Date, timezone: string) {
  let format = hourFormat.get(timezone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    });
    hourFormat.set(timezone, format);
  }
  const parts = format.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    hour: Number(get("hour")),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      get("weekday")
    ),
  };
}

const timezoneOf = (chat: Chat) => chat.timezone?.trim() || DEFAULT_TIMEZONE;

/** Everybody's year in one go, because the percentiles need all of them. */
export function computeWraps(data: WrapData): Map<number, WrapStats> {
  const { year, now, rates } = data;
  const chats = new Map(
    data.chats.filter((c) => !isTestChat(c.title)).map((c) => [c.id, c])
  );
  const rateCache = new Map<string, Decimal | null>();
  const toUnit = (currency: string) => {
    let rate = rateCache.get(currency);
    if (rate === undefined) {
      const value = convertNativeToBase(1, currency, UNIT, rates);
      rate = value === null ? null : new Decimal(value);
      rateCache.set(currency, rate);
    }
    return rate;
  };
  const startsCache = new Map<string, Date[]>();
  const monthIn = (ofYear: number, chat: Chat, date: Date) => {
    const timezone = timezoneOf(chat);
    const key = `${timezone} ${ofYear}`;
    let starts = startsCache.get(key);
    if (!starts) startsCache.set(key, (starts = monthStarts(ofYear, timezone)));
    return monthOf(date, starts);
  };

  // * Sort everything by who and where ==========================================
  const involved = new Map<number, Expense[]>();
  const loggedBy = new Map<number, Expense[]>();
  const events = new Map<number, LedgerEvent[]>();

  for (const row of data.expenses) {
    const chat = chats.get(row.chatId);
    // Without a rate it cannot be added to anything.
    const rate = toUnit(row.currency);
    if (!chat || !rate || row.date > now) continue;
    const shares = new Map(
      row.shares.map((s) => [s.userId, s.amount.times(rate)] as const)
    );
    const expense: Expense = {
      ...row,
      chat,
      shares,
      total: sum(shares.values()),
      month: monthIn(year, chat, row.date),
      lastYearMonth: monthIn(year - 1, chat, row.date),
      isSplit:
        !chat.isPrivate && [...shares.keys()].some((id) => id !== row.payerId),
    };
    pushTo(loggedBy, row.creatorId, expense);
    if (expense.isSplit)
      pushTo(events, chat.id, {
        kind: "expense",
        // When it was typed in: nobody can pay back what they do not see.
        at: row.createdAt,
        currency: row.currency,
        payerId: row.payerId,
        shares: row.shares,
      });
    if (expense.month === null) continue;
    for (const id of new Set([...shares.keys(), row.payerId]))
      pushTo(involved, id, expense);
  }

  for (const row of data.settlements) {
    const chat = chats.get(row.chatId);
    if (!chat || !toUnit(row.currency)) continue;
    pushTo(events, chat.id, {
      kind: "payment",
      at: row.createdAt,
      currency: row.currency,
      senderId: row.senderId,
      receiverId: row.receiverId,
      amount: row.amount,
    });
  }
  for (const [index, row] of data.transfers.entries())
    for (const chatId of [Number(row.sourceChatId), Number(row.targetChatId)]) {
      const leg = legFor(row, chatId);
      if (!chats.has(chatId) || !leg || !toUnit(leg.currency)) continue;
      // The debt leaves the source group and arrives in the target group.
      const leaves = Number(row.sourceChatId) === chatId;
      pushTo(events, chatId, {
        kind: "payment",
        at: row.createdAt,
        currency: leg.currency,
        senderId: leaves ? row.debtorId : row.creditorId,
        receiverId: leaves ? row.creditorId : row.debtorId,
        amount: leg.amount,
        moved: { id: String(index), leaves },
      });
    }
  const ledgers: GroupLedger[] = [...events].map(([chatId, list]) => ({
    simplify: chats.get(chatId)!.simplify,
    events: list,
  }));
  const debtOptions = {
    from: monthStarts(year, DEFAULT_TIMEZONE)[0]!,
    // In January the year is over, and what happens now is for the next one.
    to: new Date(
      Math.min(
        now.getTime(),
        monthStarts(year + 1, DEFAULT_TIMEZONE)[0]!.getTime() - 1
      )
    ),
    rateOf: (currency: string) => toUnit(currency)!,
  };
  const peaks = followPeaks(ledgers, debtOptions);
  const waits = followWaits(ledgers, debtOptions);

  // * One person at a time ======================================================
  const wraps = new Map<number, WrapStats>();
  for (const { id, baseCurrency } of data.users) {
    const mine = involved.get(id) ?? [];
    const logged = (loggedBy.get(id) ?? []).filter((e) => !e.isRecurring);
    const loggedNow = logged.filter((e) => e.month !== null);
    if (mine.length < MIN_EXPENSES && loggedNow.length < MIN_EXPENSES) continue;

    const rate = convertNativeToBase(1, UNIT, baseCurrency, rates);
    if (rate === null) continue;
    const money = (amount: Decimal) =>
      amount.times(rate).toDecimalPlaces(2).toNumber();
    const shareOf = (e: Expense) => e.shares.get(id) ?? ZERO;

    const split = mine.filter((e) => e.isSplit);
    const personal = mine.filter((e) => e.chat.isPrivate);
    const myChats = new Set(split.map((e) => e.chatId));

    const hours = tally(
      loggedNow,
      (e) => clock(e.createdAt, timezoneOf(e.chat)).hour
    );
    const weekdays = tally(
      loggedNow,
      (e) => clock(e.date, timezoneOf(e.chat)).weekday
    );
    const months = Array.from({ length: 12 }, () => 0);
    for (const e of loggedNow) months[e.month! - 1]! += 1;

    const categories = new Map<
      string,
      { emoji: string; title: string; count: number; spent: Decimal }
    >();
    for (const e of mine) {
      const found = resolveCategory(e.categoryId, e.chat.categories);
      if (!found || found.id === "base:other") continue;
      // The same custom category may exist in several groups.
      const key = found.title.toLowerCase();
      const before = categories.get(key);
      categories.set(key, {
        emoji: found.emoji,
        title: found.title,
        count: (before?.count ?? 0) + 1,
        spent: (before?.spent ?? ZERO).plus(shareOf(e)),
      });
    }
    const spent = sum(mine.map(shareOf));

    wraps.set(id, {
      version: 2,
      baseCurrency,
      asOf: now.toISOString(),
      logged: {
        count: loggedNow.length,
        lastYear: compareWithLastYear(logged),
      },
      expenses: mine.length,
      groups: myChats.size,
      top: { logged: null, expenses: null, groups: null },
      shared: split.length
        ? {
            total: money(sum(split.map((e) => e.total))),
            paid: money(
              sum(split.filter((e) => e.payerId === id).map((e) => e.total))
            ),
            share: money(sum(split.map((e) => shareOf(e)))),
          }
        : null,
      owedToMe: peaks
        .filter((p) => p.creditorId === id)
        .sort((a, b) => b.amount.cmp(a.amount))
        .slice(0, LIST)
        .map((p) => ({
          userId: p.debtorId,
          amount: money(p.amount),
          on: p.on.toISOString(),
          left: money(p.now),
        })),
      paidMe: waits
        .filter((w) => w.receiverId === id)
        .sort((a, b) => a.hours - b.hours)
        .map(({ senderId, hours, payments }) => ({
          userId: senderId,
          hours,
          payments,
        })),
      people: tally(
        split.flatMap((e) => [...new Set([...e.shares.keys(), e.payerId])]),
        (who) => (who === id ? null : who)
      )
        .slice(0, 2 * LIST)
        .map(([userId, expenses]) => ({ userId, expenses })),
      when:
        loggedNow.length >= MIN_EXPENSES
          ? {
              hour: hours[0]![0],
              hourCount: hours[0]![1],
              weekday: weekdays[0]![0],
              months,
            }
          : null,
      habits: {
        categories: [...categories.values()]
          .sort((a, b) => b.count - a.count)
          .slice(0, CATEGORIES)
          .map(({ emoji, title, count }) => ({ emoji, title, count })),
      },
      spending: spent.gt(0)
        ? [...categories.values()]
            .sort((a, b) => b.spent.cmp(a.spent))
            .slice(0, CATEGORIES)
            .map(({ emoji, title, spent: part }) => ({
              emoji,
              title,
              // Down, so the pieces never add up to more than all of it.
              percent: part.div(spent).times(100).floor().toNumber(),
            }))
            .filter(({ percent }) => percent > 0)
        : [],
      personal:
        personal.length >= MIN_EXPENSES
          ? {
              count: personal.length,
              amount: money(sum(personal.map((e) => shareOf(e)))),
            }
          : null,
    });
  }

  const all = [...wraps.values()];
  const pools = {
    logged: all.map((w) => w.logged.count),
    expenses: all.map((w) => w.expenses),
    groups: all.map((w) => w.groups),
  };
  for (const wrap of all)
    wrap.top = {
      logged: topPercent(wrap.logged.count, pools.logged),
      expenses: topPercent(wrap.expenses, pools.expenses),
      groups: topPercent(wrap.groups, pools.groups),
    };
  return wraps;

  /** The same months in both years, from the user's first full month on. */
  function compareWithLastYear(
    logged: Expense[]
  ): WrapStats["logged"]["lastYear"] {
    const first = logged.reduce<Expense | null>(
      (a, b) => (!a || b.date < a.date ? b : a),
      null
    );
    if (!first) return null;
    const before = first.date < monthStarts(year - 1, DEFAULT_TIMEZONE)[0]!;
    if (!before && first.lastYearMonth === null) return null;
    const fromMonth = before ? 1 : first.lastYearMonth! + 1;
    const toMonth = monthOf(now, monthStarts(year, DEFAULT_TIMEZONE)) ?? 12;
    // While the year runs, last year stops at the same day.
    const cutoff = new Date(now);
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    const current = logged.filter((e) => (e.month ?? 0) >= fromMonth).length;
    const previous = logged.filter(
      (e) => (e.lastYearMonth ?? 0) >= fromMonth && e.date <= cutoff
    ).length;
    if (toMonth - fromMonth < 2 || previous < MIN_EXPENSES) return null;
    return { fromMonth, toMonth, current, previous };
  }
}
