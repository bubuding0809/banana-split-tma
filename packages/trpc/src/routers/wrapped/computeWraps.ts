import { Decimal } from "decimal.js";
import { resolveCategory, type ChatCategoryRow } from "@repo/categories";
import { convertNativeToBase } from "../../utils/currencyConversion.js";
import { legFor, type TransferLegSource } from "../../utils/transferLegs.js";
import {
  followBalances,
  type GroupBalances,
  type LedgerEvent,
} from "./balances.js";
import { DEFAULT_TIMEZONE, monthOf, monthStarts } from "./season.js";
import type { WrapStats } from "./stats.js";

/** Fewer than this do not make a year worth looking back on. */
const MIN_EXPENSES = 5;
/** In a smaller pool "top 3%" would point at a person. */
export const MIN_POOL = 50;
const LIST = 5;
const HOUR_MS = 60 * 60 * 1000;
/** Everything is added up in this, then shown in the user's own currency. */
const UNIT = "USD";

const TRANSIT = /\b(bus|buses|mrt|lrt)\b/i;
const COFFEE = /\b(kopi\w*|coffees?|lattes?|cappuccinos?|espresso)\b/i;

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
  nudges: { senderId: number; sentAt: Date }[];
}

type Chat = WrapData["chats"][number];
interface Expense extends Omit<WrapData["expenses"][number], "shares"> {
  chat: Chat;
  /** Month of this year, or null. */
  month: number | null;
  lastYearMonth: number | null;
  isSplit: boolean;
  isForeign: boolean;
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
  const inChat = new Map<number, Expense[]>();
  const events = new Map<number, LedgerEvent[]>();
  const userCurrency = new Map(data.users.map((u) => [u.id, u.baseCurrency]));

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
      isForeign: row.currency !== userCurrency.get(row.payerId),
    };
    pushTo(loggedBy, row.creatorId, expense);
    if (expense.isSplit)
      pushTo(events, chat.id, {
        kind: "expense",
        // When it was typed in: nobody can pay back what they do not see.
        at: row.createdAt,
        payerId: row.payerId,
        shares: [...shares].map(([userId, amount]) => ({ userId, amount })),
      });
    if (expense.month === null) continue;
    pushTo(inChat, chat.id, expense);
    for (const id of new Set([...shares.keys(), row.payerId]))
      pushTo(involved, id, expense);
  }

  const received = new Map<number, Decimal[]>();
  const sent = new Map<number, Decimal[]>();
  for (const row of data.settlements) {
    const chat = chats.get(row.chatId);
    const rate = toUnit(row.currency);
    if (!chat || !rate) continue;
    const amount = row.amount.times(rate);
    pushTo(events, chat.id, {
      kind: "payment",
      at: row.createdAt,
      senderId: row.senderId,
      receiverId: row.receiverId,
      amount,
      isPayment: true,
    });
    if (row.date > now || monthIn(year, chat, row.date) === null) continue;
    pushTo(received, row.receiverId, amount);
    pushTo(sent, row.senderId, amount);
  }
  for (const row of data.transfers)
    for (const chatId of [Number(row.sourceChatId), Number(row.targetChatId)]) {
      const leg = legFor(row, chatId);
      const rate = leg && toUnit(leg.currency);
      if (!chats.has(chatId) || !leg || !rate) continue;
      // The debt leaves the source group and arrives in the target group.
      const leaves = Number(row.sourceChatId) === chatId;
      pushTo(events, chatId, {
        kind: "payment",
        at: row.createdAt,
        senderId: leaves ? row.debtorId : row.creditorId,
        receiverId: leaves ? row.creditorId : row.debtorId,
        amount: leg.amount.times(rate),
        isPayment: false,
      });
    }
  const balances = new Map<number, GroupBalances>(
    [...events].map(([chatId, list]) => [chatId, followBalances(list)])
  );
  const nudges = new Map(
    tally(data.nudges, (nudge) => {
      const starts = monthStarts(year, DEFAULT_TIMEZONE);
      return monthOf(nudge.sentAt, starts) === null ? null : nudge.senderId;
    })
  );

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
    const flow = (amounts: Decimal[] = []) => ({
      count: amounts.length,
      amount: money(sum(amounts)),
    });
    const shareOf = (e: Expense, who = id) => e.shares.get(who) ?? ZERO;

    const split = mine.filter((e) => e.isSplit);
    const personal = mine.filter((e) => e.chat.isPrivate);
    const myChats = new Set(split.map((e) => e.chatId));

    // Fronting: only bills one of the two paid and the other had a part in
    const given = new Map<number, Decimal>();
    const got = new Map<number, Decimal>();
    for (const e of split)
      if (e.payerId === id) {
        for (const [who, amount] of e.shares)
          if (who !== id) given.set(who, (given.get(who) ?? ZERO).plus(amount));
      } else got.set(e.payerId, (got.get(e.payerId) ?? ZERO).plus(shareOf(e)));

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

    const categoriesOf = (list: Expense[]) => {
      const seen = new Map<string, { emoji: string; title: string }>();
      const counts = tally(list, (e) => {
        const found = resolveCategory(e.categoryId, e.chat.categories);
        if (!found || found.id === "base:other") return null;
        // The same custom category may exist in several groups.
        const key = found.title.toLowerCase();
        seen.set(key, { emoji: found.emoji, title: found.title });
        return key;
      });
      return counts.map(([key, count]) => ({ ...seen.get(key)!, count }));
    };

    // A trip is a group that mostly spent abroad or on travel.
    const trips = [...myChats].flatMap((chatId) => {
      const all = inChat.get(chatId)!.filter((e) => e.isSplit);
      const own = split.filter((e) => e.chatId === chatId);
      const abroad = all.filter((e) => e.isForeign).length * 2 > all.length;
      const travel =
        all.filter((e) => e.categoryId === "base:travel").length * 5 >=
        all.length;
      if (own.length < MIN_EXPENSES || !(abroad || travel)) return [];
      const total = money(sum(own.map((e) => e.total)));
      return { chatId, expenses: own.length, total };
    });

    const openTabs: WrapStats["openTabs"] = [];
    const waits = new Map<number, number[]>();
    for (const [chatId, group] of balances) {
      const tab = group.owed.get(id);
      const days = tab
        ? Math.floor((now.getTime() - tab.since.getTime()) / (24 * HOUR_MS))
        : 0;
      if (tab && days >= 7)
        openTabs.push({ chatId, days, amount: money(tab.amount) });
      for (const c of group.cleared)
        if (
          c.userId !== id &&
          c.owedTo.includes(id) &&
          monthIn(year, chats.get(chatId)!, c.to) !== null
        )
          pushTo(
            waits,
            c.userId,
            (c.to.getTime() - c.from.getTime()) / HOUR_MS
          );
    }

    const wasPaid = received.get(id);
    const hasPaid = sent.get(id);
    wraps.set(id, {
      version: 1,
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
      covered: [...given]
        .sort((a, b) => b[1].cmp(a[1]))
        .slice(0, LIST)
        .map(([userId, amount]) => ({
          userId,
          given: money(amount),
          received: money(got.get(userId) ?? ZERO),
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
      trips: trips.sort((a, b) => b.expenses - a.expenses).slice(0, LIST),
      habits: {
        transit: mine.filter((e) => TRANSIT.test(e.description)).length,
        coffee: mine.filter((e) => COFFEE.test(e.description)).length,
        recurring: mine.filter((e) => e.isRecurring).length,
        categories: categoriesOf(mine).slice(0, 3),
      },
      personal:
        personal.length >= MIN_EXPENSES
          ? {
              ...flow(personal.map((e) => shareOf(e))),
              category: categoriesOf(personal)[0] ?? null,
            }
          : null,
      settled:
        wasPaid || hasPaid
          ? {
              received: flow(wasPaid),
              sent: flow(hasPaid),
              nudges: nudges.get(id) ?? 0,
            }
          : null,
      openTabs: openTabs.sort((a, b) => b.days - a.days).slice(0, LIST),
      // Once may be luck.
      fastest: [...waits]
        .filter(([, list]) => list.length >= 2)
        .map(([userId, list]) => ({
          userId,
          hours: Math.round(list.reduce((a, b) => a + b, 0) / list.length),
          tabs: list.length,
        }))
        .sort((a, b) => a.hours - b.hours)
        .slice(0, LIST),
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
