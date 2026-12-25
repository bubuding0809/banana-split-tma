import { z } from "zod";
import { adminProcedure } from "../../trpc.js";
import { sendWraps } from "../wrapped/sendWraps.js";

export default adminProcedure
  .input(
    z.object({
      to: z.union([z.array(z.number()).min(1).max(100), z.literal("everyone")]),
      /** Only counts who would get it. Say `false` to really send. */
      dryRun: z.boolean().default(true),
    })
  )
  .mutation(({ input, ctx }) =>
    sendWraps(ctx, input.to, { dryRun: input.dryRun })
  );
