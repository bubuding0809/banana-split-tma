import { bot } from "../src/bot.js";
import { assertSafeToPoll } from "../src/utils/liveBot.js";

console.log("Starting bot in local long-polling mode...");

process.once("SIGINT", () => bot.stop());
process.once("SIGTERM", () => bot.stop());

await assertSafeToPoll(bot.api);

bot.start({
  onStart: (botInfo) => {
    console.log(`Bot @${botInfo.username} started successfully!`);
  },
});
