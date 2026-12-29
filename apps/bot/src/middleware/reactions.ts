import { BotContext } from "../types.js";
import { NextFunction } from "grammy";
import { reactWithFallback } from "../utils/reactions.js";

// Acknowledge any message intended for the bot with an instant reaction so the
// user sees something happen even before the actual handler runs. We don't
// react to every message in a group — only ones routed at the bot.
export async function reactionsMiddleware(ctx: BotContext, next: NextFunction) {
  // Fire-and-forget so we don't block downstream handlers.
  if (isForBot(ctx)) {
    const text = ctx.message?.text ?? "";
    void reactWithFallback(
      ctx,
      /^\/(start|pin|help)\b/i.test(text) ? ["🍌", "👍"] : undefined
    );
  }

  await next();
}

function isForBot(ctx: BotContext): boolean {
  if (!ctx.message) return false;

  // Linked-channel posts auto-forward into the discussion group. We don't
  // want to react to those even if they happen to contain `/` or `@bot`.
  if (ctx.message.is_automatic_forward) return false;

  // Any message in a private chat is meant for the bot.
  if (ctx.chat?.type === "private") return true;

  const text = ctx.message.text || ctx.message.caption || "";
  if (!text.startsWith("/")) return false;

  // A `/cmd@target_bot` is bot-targeted ONLY if `target_bot` matches us. A
  // bare `/cmd` (no @target) is still ambiguous in multi-bot groups; we
  // accept it because grammY treats it that way and other handlers will
  // ignore it if not theirs.
  const target = text.split(/\s+/)[0]?.split("@")[1];
  const botUsername = ctx.me?.username;
  return (
    !target ||
    !botUsername ||
    target.toLowerCase() === botUsername.toLowerCase()
  );
}
