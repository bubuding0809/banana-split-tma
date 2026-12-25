import { z } from "zod";
import { adminProcedure } from "../../trpc.js";
import { MAX_SEND, sendWraps } from "../wrapped/sendWraps.js";

export default adminProcedure
  .input(
    z.object({
      userIds: z.array(z.bigint()).min(1).max(MAX_SEND),
      /** Also message those who have the message already. */
      again: z.boolean().default(false),
    })
  )
  .mutation(({ input, ctx }) =>
    sendWraps(ctx, input.userIds, { again: input.again })
  );
