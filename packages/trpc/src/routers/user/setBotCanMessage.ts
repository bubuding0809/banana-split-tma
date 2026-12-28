import { z } from "zod";
import { serverProcedure } from "../../trpc.js";
import { setBotCanMessage } from "../../utils/botMessages.js";

/** The bot sees when people start, block or unblock it. */
export default serverProcedure
  .input(z.object({ userId: z.number(), can: z.boolean() }))
  .mutation(async ({ input, ctx }) => {
    await setBotCanMessage(ctx.db, [input.userId], input.can);
  });
