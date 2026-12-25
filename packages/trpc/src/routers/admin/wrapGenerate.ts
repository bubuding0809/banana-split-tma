import { z } from "zod";
import { adminProcedure } from "../../trpc.js";
import { generateWraps } from "../wrapped/generateWraps.js";

/** Answers with counts only, never with anybody's numbers. */
export default adminProcedure
  .input(
    z.object({
      /** People to write a Wrapped for, or "everyone". */
      to: z.union([z.array(z.number()).min(1).max(500), z.literal("everyone")]),
    })
  )
  .mutation(({ input, ctx }) =>
    generateWraps(ctx.db, input.to === "everyone" ? undefined : input.to)
  );
