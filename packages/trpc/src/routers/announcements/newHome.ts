import {
  createBroadcast,
  type BroadcastContext,
} from "../../services/broadcast.js";
import { fetchClip } from "../../services/clip.js";
import type { Db } from "../../trpc.js";
import { NEW_HOME_PARAM } from "../../utils/newHomeParam.js";
import { appLink, messageStates } from "../wrapped/messages.js";

const MESSAGE =
  "🏡 **Banana has a new home**\n\nAll your groups, now on one screen. Swipe to get from one to the next.";
const BUTTON = "👀 Show me around";
const CLIP = "new-home.mp4";

/**
 * Who the bot can write to and is in a group, because without one there is
 * nothing new to see. Only looks, and sends nothing.
 */
export async function listNewHome(db: Db, only?: bigint[]) {
  const [users, total] = await Promise.all([
    db.user.findMany({
      where: {
        ...(only && { id: { in: only } }),
        botCanMessage: true,
        chats: { some: { type: { in: ["group", "supergroup"] } } },
      },
      select: { id: true, firstName: true, lastName: true },
    }),
    db.user.count(),
  ]);
  const messages = await messageStates(
    db,
    users.map(({ id }) => id),
    NEW_HOME_PARAM
  );
  const people = users
    .map(({ id, firstName, lastName }) => ({
      userId: id,
      firstName,
      lastName,
      message: messages.get(id) ?? ("none" as const),
    }))
    .sort((a, b) => a.firstName.localeCompare(b.firstName));
  return { text: MESSAGE, button: BUTTON, people, total };
}

/** Skips who got it before, unless `again`. */
export async function sendNewHome(
  ctx: BroadcastContext,
  userIds: bigint[],
  again = false
) {
  const { people } = await listNewHome(ctx.db, userIds);
  const targets = people.filter(({ message }) => again || message !== "sent");
  const skipped = userIds.length - targets.length;
  if (!targets.length) return { sent: 0, failed: 0, skipped };

  const [{ username }, buffer] = await Promise.all([
    ctx.teleBot.getMe(),
    fetchClip(CLIP, ctx.log),
  ]);
  const { successCount, failCount } = await createBroadcast(ctx, {
    message: MESSAGE,
    media: buffer && { kind: "animation", buffer, filename: CLIP },
    targetUserIds: targets.map(({ userId }) => Number(userId)),
    button: { text: BUTTON, url: appLink(username, NEW_HOME_PARAM) },
    createdByTelegramId: null,
  });
  return { sent: successCount, failed: failCount, skipped };
}
