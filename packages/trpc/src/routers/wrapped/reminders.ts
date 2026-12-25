import { TRPCError } from "@trpc/server";
import {
  createBroadcast,
  type BroadcastContext,
} from "../../services/broadcast.js";
import type { Db } from "../../trpc.js";
import { fetchExchangeRates } from "../../utils/currencyApi.js";
import { getBalancesOf } from "../expenseShare/getMyBalancesAcrossChats.js";
import { sumByCounterparty } from "../expenseShare/getMyCounterpartyBalances.js";
import { appLink, messageStates, squareParam } from "./messages.js";
import { isReminderSeason, wrappedYear } from "./season.js";

const MESSAGE = "New year, same tab. Settle up in Banana.";

export interface ReminderDeps {
  now: () => Date;
  fetchRates: () => Promise<Record<string, number>>;
}
const defaultDeps: ReminderDeps = {
  now: () => new Date(),
  fetchRates: async () => (await fetchExchangeRates("USD")).rates,
};

/**
 * Who the bot can write to and has open balances right now, by the same rules
 * as the balances on their personal page. Only looks, and sends nothing.
 */
export async function listReminders(
  db: Db,
  { now, fetchRates }: ReminderDeps = defaultDeps,
  only?: bigint[]
) {
  const date = now();
  const year = wrappedYear(date) + 1;
  // /start makes a private chat with the id of the user.
  const started = await db.chat.findMany({
    where: { type: "private", ...(only && { id: { in: only } }) },
    select: { id: true },
  });
  const users = await db.user.findMany({
    where: { id: { in: started.map((chat) => chat.id) } },
    select: { id: true, firstName: true, lastName: true, baseCurrency: true },
  });
  const ids = users.map((user) => user.id);
  const [rates, balances, messages] = await Promise.all([
    fetchRates(),
    getBalancesOf(ids, db),
    messageStates(db, ids, squareParam(year)),
  ]);
  const people = users
    .filter(
      ({ id, baseCurrency }) =>
        sumByCounterparty(balances.get(id) ?? [], baseCurrency, rates).size > 0
    )
    .map(({ id, firstName, lastName }) => ({
      userId: id,
      firstName,
      lastName,
      message: messages.get(id) ?? ("none" as const),
    }))
    .sort((a, b) => a.firstName.localeCompare(b.firstName));
  return { year, text: MESSAGE, canSend: isReminderSeason(date), people };
}

/** Skips who settled up in the meantime, and who got the message before. */
export async function sendReminders(
  ctx: BroadcastContext,
  userIds: bigint[],
  deps: ReminderDeps = defaultDeps
) {
  const { year, canSend, people } = await listReminders(ctx.db, deps, userIds);
  if (!canSend)
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "This message can only go out in January.",
    });
  const targets = people.filter(({ message }) => message !== "sent");
  const skipped = userIds.length - targets.length;
  if (!targets.length) return { sent: 0, failed: 0, skipped };

  const { username } = await ctx.teleBot.getMe();
  const { successCount, failCount } = await createBroadcast(ctx, {
    message: MESSAGE,
    targetUserIds: targets.map(({ userId }) => Number(userId)),
    button: {
      text: "Open my balances",
      url: appLink(username, squareParam(year)),
    },
    createdByTelegramId: null,
  });
  return { sent: successCount, failed: failCount, skipped };
}
